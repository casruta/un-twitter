# Test plan

## Repeatable browser checks

Install and run the browser suite from the repository root.

```sh
npm ci
npx playwright install chromium
npm test
```

The suite loads the unpacked Manifest V3 extension in fresh Chromium profiles. It serves synthetic X pages at intercepted X and Twitter URLs, so the real manifest and content scripts run with fictional accounts. The tests need no X session. They check what is visible and keyboard-focusable, including after asynchronous updates.

To use an existing Chromium installation that allows unpacked extensions, set `CHROMIUM_EXECUTABLE_PATH` when running `npm test`.

| Case | Pass condition |
| --- | --- |
| Home timeline | Every timeline post on Home is hidden, including your own, promoted and quoted posts. The tabs, composer and navigation stay visible and usable. Hidden posts never receive keyboard focus or paint a frame. |
| Sidebar trends | The “What’s happening” and “Today’s News” boxes are hidden on Home and other pages. Search, Who to follow and the footer stay visible. |
| Explore | Trend rows are hidden. Explore’s search and posts stay visible. |
| Rest of X | Profiles, search results, messages, notifications and individual posts show normally, quotes included. Back, Forward and in-app navigation to Home hide the timeline again. |
| Dynamic rows | Posts stay hidden when switching between For You and Following and when X adds rows. |
| Composer over Home | Opening the composer from Home or directly, and its drafts screen, keeps the timeline hidden behind it. |
| Other languages | Home in another display language hides the same things and leaves no blank space. |
| Newer X app | On a copy of X’s newer web app, Home posts, trends and news are hidden, with no warning. The composer, tabs, search, Relevant people, Who to follow and other pages’ posts stay. |
| Everything else | On every kind of page in both apps, each element outside the Home feed, trends and news looks the same with hiding on as with it off. |
| Toggle and persistence | Turning hiding off shows the timeline and trends in open tabs. Turning it on hides them again. The setting survives a reload and applies in a second tab. |
| Renamed markers | If the timeline’s test IDs and labels disappear, Home posts are still hidden and the popup shows a warning. The warning clears on a normal Home page. |

## Live Chrome smoke test

1. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the `extension` folder containing `manifest.json`.
2. In a signed-in Chrome profile, confirm that Home shows posts and the sidebar shows trends with hiding off. Turn hiding on. Home should show only the tabs and composer, and the sidebar should show search and Who to follow but no trends.
3. Scroll down on Home. The page should end below the composer, and Chrome’s Network panel should not show X loading more posts over and over.
4. Post or draft from the Home composer, then open the composer from the side menu. Open Notifications, Messages, a profile, an individual post and Explore. Each should look normal, except that Explore has no trend rows.
5. Open the extension’s menu and check that it shows no warning. Toggle hiding off and on while Home is open, then open Home in a new tab and check that both tabs use the same setting.

## Release criteria

All repeatable checks pass and the live smoke test passes on the current stable Chrome. Do it on both of X’s web apps if you have accounts on each: the newer one has a `data-app-version` attribute on the page’s `html` element. Record the browser version, the app, and any cases covered only by synthetic pages. A visible Home timeline post or trend with hiding on, a broken Home control, or anything hidden outside the timeline and trends blocks release.

## Version 0.2.0 verification

All 12 synthetic page tests passed in Chromium on GitHub Actions (Ubuntu 24.04, Playwright 1.58.2) on Dec 23, 2026. They cover both X web apps. The signed-in smoke test is pending.

The Tests workflow in `.github/workflows/test.yml` runs the suite on every push and pull request, and can be started by hand from the Actions tab.
