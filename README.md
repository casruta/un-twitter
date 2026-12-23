# Un Twitter

Un Twitter hides two things on X: the posts in your **Home** timeline (both **For You** and **Following**) and **trending topics**. Everything else is left as it is. You can still post from Home, and the Home tabs, search, Who to follow, Explore, profiles, search results, messages, notifications and individual posts all work as usual.

## Install in Chrome

1. Fetch this repository with Git or [download it as a ZIP](https://github.com/casruta/un-twitter/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder containing `manifest.json`.
4. Open X Home. Reload any X tab that was already open during installation.

Hiding starts on. Open **Un Twitter** from Chrome’s Extensions menu to turn **Hide timeline and trending** on or off. You can pin the extension to keep the switch one click away.

## What gets hidden

- **Home timeline:** every post in the timeline list on Home, including your own, promoted posts and suggestions placed in the feed. The composer and tabs above it stay.
- **Trending topics:** the “What’s happening” and “Today’s News” boxes in the sidebar, and trend and news rows on Explore. The rest of Explore stays.

## When X changes its page

X has two web apps and is moving accounts from the older to the newer one. Un Twitter works with both, in any display language. It finds the timeline and trends by X’s test IDs, page structure and link addresses, which change less often than its styling.

Posts on Home are never visible while hiding is on. If X changes its page so that Un Twitter no longer recognizes the timeline, the extension’s menu shows a warning, so you know an update is needed. The warning clears once the normal hiding works again. It covers Home posts only: if trends start showing, check for an update.

It applies to X and Twitter pages in Chrome, stores its setting locally, and makes no network requests of its own. See the [test plan](TEST_PLAN.md) for automated checks and the signed-in X smoke test.
