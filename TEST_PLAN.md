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
| Sidebar trends | The “What’s happening” box is hidden on Home and other pages. Search, Who to follow and the footer stay visible. |
| Explore | Trend rows are hidden. Explore’s search and posts stay visible. |
| Rest of X | Profiles, search results, messages, notifications and individual posts show normally, quotes included. Back, Forward and in-app navigation to Home hide the timeline again. |
| Dynamic rows | Posts stay hidden when switching between For You and Following and when X adds rows. |
| Composer over Home | Opening the composer from Home keeps the timeline hidden behind it. |
| Toggle and persistence | Turning hiding off shows the timeline and trends in open tabs. Turning it on hides them again. The setting survives a reload and applies in a second tab. |
| Renamed markers | If the timeline’s test IDs and labels disappear, Home posts are still hidden and the popup shows a warning. The warning clears on a normal Home page. |

## Live Chrome smoke test

1. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the `extension` folder containing `manifest.json`.
2. In a signed-in Chrome profile, confirm that Home shows posts and the sidebar shows trends with hiding off. Turn hiding on. Home should show only the tabs and composer, and the sidebar should show search and Who to follow but no trends.
3. Post or draft from the Home composer, then open the composer from the side menu. Open Notifications, Messages, a profile, an individual post and Explore. Each should look normal, except that Explore has no trend rows.
4. Open the extension’s menu and check that it shows no warning. Toggle hiding off and on while Home is open, then open Home in a new tab and check that both tabs use the same setting.

## Release criteria

All repeatable checks pass and the live smoke test passes on the current stable Chrome. Record the browser version and any cases covered only by synthetic pages. A visible Home timeline post or trend with hiding on, a broken Home control, or anything hidden outside the timeline and trends blocks release.

## Version 0.2.0 verification

The synthetic page tests and the signed-in smoke test are pending. The extension’s scripts pass a syntax check.
