(() => {
  const homeMarker = "data-untwitter-home";
  const ownPostMarker = "data-untwitter-own-post";
  const ownQuoteMarker = "data-untwitter-own-quote";
  const post = 'article[data-testid="tweet"]';
  const timelinePost = `[data-testid="primaryColumn"] [data-testid="cellInnerDiv"] ${post}`;
  const userName = '[data-testid="User-Name"]';
  const explicitQuote = '[data-testid="quoteTweet"]';
  const quote = [
    explicitQuote,
    `[role="link"]:has(:is(${userName}, [data-testid="tweetText"]))`,
    `a[href*="/status/"]:has(:is(${userName}, [data-testid="tweetText"]))`,
  ].join(", ");
  const promotion = '[data-testid="placementTracking"], [data-testid="promotedIndicator"]';
  const supportedHost = /^(?:(?:www|mobile)\.)?(?:x|twitter)\.com$/;
  const profilePath = /^\/([a-z0-9_]{1,15})\/?$/i;
  const postPath = /^\/([a-z0-9_]{1,15})\/status\/\d+(?:\/|$)/i;
  const handleText = /^@([a-z0-9_]{1,15})$/i;
  const homePath = /^\/home\/?$/;
  const composerPath = /^\/compose\/(?:post|tweet)\/?$/;

  let enabled = true;
  let settingChanged = false;
  let previousPath = "";
  let homeBehindComposer = false;

  function linkHandle(link, pathPattern) {
    if (!link || !supportedHost.test(link.hostname)) return null;
    return link.pathname.match(pathPattern)?.[1].toLowerCase() ?? null;
  }

  function activeHandle() {
    const profileLink = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    const profile = linkHandle(profileLink, profilePath);
    const switcher = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
    const avatar = switcher?.querySelector('[data-testid^="UserAvatar-Container-"]');
    const avatarId = avatar?.getAttribute("data-testid");
    let account = avatarId?.match(/^UserAvatar-Container-([a-z0-9_]{1,15})$/i)?.[1].toLowerCase();

    if (!account && switcher) {
      const handles = new Set();
      for (const label of switcher.querySelectorAll('[dir="ltr"]')) {
        const handle = label.textContent.trim().match(handleText)?.[1];
        if (handle) handles.add(handle.toLowerCase());
      }
      if (handles.size === 1) [account] = handles;
    }

    // The navigation link and account switcher can update at different times.
    if (profile && account && profile !== account) return null;
    return profile ?? account ?? null;
  }

  function authorIn(container) {
    for (const name of container.querySelectorAll(userName)) {
      const nestedQuote = name.closest(quote);
      if (nestedQuote && nestedQuote !== container && container.contains(nestedQuote)) continue;
      if (container.matches(post) && name.closest(post) !== container) continue;

      // Read the first author header outside embedded posts. A quoted self post
      // is never evidence that the outer post was authored by this account.
      let author = null;
      for (const link of name.querySelectorAll("a[href]")) {
        const handle = linkHandle(link, profilePath) ?? linkHandle(link, postPath);
        if (!handle) continue;
        if (author && author !== handle) return null;
        author = handle;
      }
      return author;
    }
    return null;
  }

  function quoteAuthor(container) {
    const child = container.firstElementChild;
    if (container.matches(explicitQuote) && container.childElementCount === 1
      && child.matches(quote) && container.textContent.trim() === child.textContent.trim()) {
      // Some wrappers contain only the clickable quote card.
      return quoteAuthor(child);
    }
    return authorIn(container);
  }

  function filterHome() {
    const path = location.pathname;
    if (path !== previousPath) {
      homeBehindComposer = composerPath.test(path) && (homePath.test(previousPath) || homeBehindComposer);
      previousPath = path;
    }
    const isHome = homePath.test(path) || homeBehindComposer;
    const root = document.documentElement;
    if (!root) return;

    root.toggleAttribute(homeMarker, enabled && isHome);
    if (!enabled || !isHome) return;

    const account = activeHandle();
    for (const article of document.querySelectorAll(timelinePost)) {
      const isOwn = Boolean(account) && !article.closest(promotion)
        && !article.querySelector(promotion) && authorIn(article) === account;

      if (isOwn) {
        for (const embedded of article.querySelectorAll(quote)) {
          embedded.toggleAttribute(ownQuoteMarker, quoteAuthor(embedded) === account);
        }
      }
      article.toggleAttribute(ownPostMarker, isOwn);
    }
  }

  // Run after X applies each batch of DOM updates, before the next paint. The
  // stylesheet hides new posts until their author has been identified.
  const changes = new MutationObserver(filterHome);
  changes.observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-testid", "dir", "href", "role"],
  });
  // Navigation API events observe push/replaceState across JS worlds.
  window.navigation?.addEventListener("currententrychange", filterHome);
  window.addEventListener("popstate", filterHome);
  window.addEventListener("pageshow", filterHome);
  filterHome();

  chrome.storage.onChanged.addListener((updates, area) => {
    if (area !== "local" || !updates.enabled) return;
    settingChanged = true;
    enabled = updates.enabled.newValue !== false;
    filterHome();
  });
  chrome.storage.local.get({ enabled: true }, (settings) => {
    if (chrome.runtime.lastError || settingChanged) return;
    enabled = settings.enabled !== false;
    filterHome();
  });
})();
