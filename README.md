# X Timeline Filter

A planned Chrome extension that hides other people's posts in X's Home timeline. The sidebar, search, composer, and Home tabs remain available. Profiles, search results, messages, and individual post pages behave normally.

## First version

- Filter both **For You** and **Following**, including posts inserted after the page loads.
- Keep posts authored by the active account. Hide quoted posts from other accounts inside those posts. Hide promoted posts and reposts that display another account's post.
- Provide a **Hide Home timeline posts** toggle in the Chrome toolbar. Filtering starts enabled, and Chrome stores the preference locally.
- Use a Manifest V3 content script and scoped stylesheet on X and Twitter. Identify Home timeline rows and the original post author using page markup. Reapply the filter when X changes routes, replaces rows, or switches accounts. Keep page data on-device.

If author detection fails, hide the affected Home post instead of guessing. If X changes its timeline markup, use the release checks in the [test plan](TEST_PLAN.md) to verify compatibility.

This repository currently contains the project scope and test plan. The extension is pending implementation.
