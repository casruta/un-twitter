(() => {
  // Root attributes the stylesheet keys off. Everything else on X is left alone.
  const onMarker = "data-untwitter-on";
  const homeMarker = "data-untwitter-home";
  const fallbackMarker = "data-untwitter-fallback";

  const homePath = /^\/home\/?$/;
  const composerPath = /^\/compose\/(?:post|tweet)\/?$/;

  // How long Home may go without X's usual page parts before we warn.
  const layoutGraceMs = 10000;

  let enabled = true;
  let settingChanged = false;
  let previousPath = "";
  let homeBehindComposer = false;
  let homeSince = 0;
  let lastReport = "";
  let checkQueued = false;

  function isVisible(element) {
    if (!element.getClientRects().length) return false;
    return getComputedStyle(element).visibility !== "hidden";
  }

  // Tell the popup whether hiding still matches X's page. Only writes when the
  // result changes, so storage is not touched on every page update.
  function report(problem) {
    const key = problem ?? "ok";
    if (key === lastReport) return;
    lastReport = key;
    try {
      if (problem) {
        chrome.storage.local.set({ layoutWarning: { problem, at: Date.now() } });
      } else {
        chrome.storage.local.remove("layoutWarning");
      }
    } catch {
      // The extension was reloaded or removed while this tab stayed open.
    }
  }

  // If X renames the markers the stylesheet uses, posts could show again. When
  // that happens, fall back to hiding every post on Home and warn in the popup.
  function checkHome() {
    checkQueued = false;
    const root = document.documentElement;
    if (!enabled || !root?.hasAttribute(homeMarker)) return;

    const column = document.querySelector('[data-testid="primaryColumn"]');
    const scope = column ?? document.querySelector("main");
    const leaked = Boolean(scope) && [...scope.querySelectorAll("article")].some(isVisible);
    const timeline = column?.querySelector('[aria-label^="Timeline: "], [data-testid="cellInnerDiv"]');

    if (leaked) {
      root.setAttribute(fallbackMarker, "");
      report("posts");
    } else if (!column && Date.now() - homeSince > layoutGraceMs && document.querySelector("main")) {
      root.setAttribute(fallbackMarker, "");
      report("layout");
    } else if (timeline && !root.hasAttribute(fallbackMarker)) {
      report(null);
    }
  }

  function queueCheck() {
    if (checkQueued || !document.documentElement?.hasAttribute(homeMarker)) return;
    checkQueued = true;
    // Check after X has painted the latest batch of changes.
    requestAnimationFrame(() => setTimeout(checkHome, 0));
  }

  function update() {
    const path = location.pathname;
    if (path !== previousPath) {
      homeBehindComposer = composerPath.test(path) && (homePath.test(previousPath) || homeBehindComposer);
      previousPath = path;
    }
    const root = document.documentElement;
    if (!root) return;

    const isHome = enabled && (homePath.test(path) || homeBehindComposer);
    const wasHome = root.hasAttribute(homeMarker);
    root.toggleAttribute(onMarker, enabled);
    root.toggleAttribute(homeMarker, isHome);
    if (!isHome) root.removeAttribute(fallbackMarker);
    if (isHome && !wasHome) homeSince = Date.now();
    queueCheck();
  }

  // Run after X applies each batch of DOM updates, before the next paint. The
  // stylesheet already hides the timeline, so nothing flashes while this runs.
  const changes = new MutationObserver(update);
  changes.observe(document, { subtree: true, childList: true });
  // Navigation API events observe push/replaceState across JS worlds.
  window.navigation?.addEventListener("currententrychange", update);
  window.addEventListener("popstate", update);
  window.addEventListener("pageshow", update);
  setInterval(queueCheck, 2000);
  update();

  chrome.storage.onChanged.addListener((updates, area) => {
    if (area !== "local" || !updates.enabled) return;
    settingChanged = true;
    enabled = updates.enabled.newValue !== false;
    update();
  });
  chrome.storage.local.get({ enabled: true }, (settings) => {
    if (chrome.runtime.lastError || settingChanged) return;
    enabled = settings.enabled !== false;
    update();
  });
})();
