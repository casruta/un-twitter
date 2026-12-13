# Test plan

## Repeatable browser checks

After implementation, run the unpacked Manifest V3 extension in a fresh Chromium profile. Serve synthetic X-shaped pages at intercepted X URLs so the real manifest matches and content scripts run with no account or internet dependency. Use fictional accounts. Assert what is visible and keyboard-focusable in the browser, including after asynchronous updates.

| Case | Pass condition |
| --- | --- |
| Mixed Home timeline | The active account's post remains visible. Followed, recommended, promoted, and reposted posts from other accounts are hidden. |
| Quotes and author identity | The active account's text remains visible on its quote post while the other account's quote is hidden. Matching display names and repost attribution never count as authorship. |
| Delayed or unknown identity | Unidentified Home posts stay hidden. Once the active account is identified, its own posts appear. Switching accounts reclassifies existing rows. |
| Refresh, tab changes, and dynamic rows | Other accounts' posts stay hidden on reload, when switching between For You and Following, and when scrolling or when X inserts or reuses rows. |
| Route changes | Direct visits and in-app navigation to profiles, search results, messages, notifications, and individual posts show normal content. Browser Back restores the Home filter. |
| Preserved Home controls | Navigation, tabs, search, and the composer remain visible and usable with mouse and keyboard. Hidden post actions never receive keyboard focus. |
| Toggle and persistence | Turning the filter off restores the feed in the open tab. Turning it on hides other accounts' posts again. The setting survives a reload and applies in a second tab. |

For initial rendering, delay author lookup and sample rendered frames during a cold load and a client-side return to Home. Any frame that shows another account's post with filtering enabled fails the check.

## Live Chrome smoke test

1. Once the extension exists, open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the folder containing `manifest.json`.
2. In a signed-in Chrome profile, confirm that **For You** and **Following** have posts with filtering off. Enable filtering, reload and switch between the tabs, then scroll. Feed posts from other accounts should disappear while the surrounding controls remain usable.
3. Open the Home composer, type a draft, and discard it. Open a profile and an individual post from another account, then use Back to return to Home. Confirm the filter applies again.
4. Toggle the filter off and on while Home is open, then open Home in a new tab. Check that both tabs use the same setting. If a known own post, quote post, or promoted post is unavailable on live Home, record that case as fixture-tested only.

## Release criteria

All repeatable checks pass and the live smoke test passes on the current stable Chrome. Record the browser version, which Home tabs were exercised, and any cases covered only by synthetic pages. A visible third-party post on enabled Home, a hidden own post after account identification, a broken Home control, or a filtered post on another page blocks release.
