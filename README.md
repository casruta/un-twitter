# Un Twitter

Un Twitter hides other people’s posts from the **For You** and **Following** timelines on X Home. The sidebar, search, composer, and Home tabs stay visible. You can still view profiles, search results, messages, notifications, and individual posts.

## Install in Chrome

1. Fetch this repository with Git or [download it as a ZIP](https://github.com/casruta/un-twitter/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder containing `manifest.json`.
4. Open X Home. Reload any X tab that was already open during installation.

Filtering starts on. Open **Un Twitter** from Chrome’s Extensions menu to turn **Hide Home timeline posts** on or off. You can pin the extension to keep the switch one click away.

## How filtering works

Un Twitter keeps posts it can identify as yours and hides other accounts’ quotes inside your posts. Unidentified posts stay hidden while the filter is on. It applies to X and Twitter pages in Chrome, stores the toggle locally, and makes no network requests of its own.

The filter relies on X’s page markup. Some feed rows may leave blank space so X can keep scrolling and loading rows normally. See the [test plan](TEST_PLAN.md) for automated checks and the signed-in X smoke test.
