(() => {
  // Root attributes the stylesheet keys off. Everything else on X is left alone.
  const onMarker = "data-untwitter-on";
  const homeMarker = "data-untwitter-home";
  const exploreMarker = "data-untwitter-explore";
  const fallbackMarker = "data-untwitter-fallback";

  const homePath = /^\/(?:home\/?)?$/;
  const explorePath = /^\/explore(?:\/|$)/;
  // The composer and its drafts, schedule and media screens.
  const composerPath = /^\/compose\/(?:post|tweet)(?:\/|$)/;

  // The Home timeline in X's older and newer web apps, as in content.css.
  const timelines = [
    '[data-testid="primaryColumn"] :is([aria-label^="Timeline: "], :has(> [data-testid="cellInnerDiv"]))',
    "main section:not(header *):has(li[data-index])",
  ].join(", ");
  // Parts that show the page is one of the two apps' Home.
  const knownLayout = '[data-testid="primaryColumn"], [role="tab"][data-pinned-timeline]';

  // How long a post may sit outside the timeline before the backup takes over.
  // X can briefly draw one there while it changes pages.
  const strayGraceMs = 1500;
  // How long Home may go without X's usual page parts before we warn.
  const layoutGraceMs = 10000;

  let enabled = true;
  let settingChanged = false;
  let previousPath = null;
  let homeBehindComposer = false;
  let homeSince = 0;
  let straySince = 0;
  let lastReport = "";
  let checkQueued = false;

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

  // The stylesheet keeps every Home post invisible. If X changes its page so
  // that posts are no longer inside a timeline we know, remove the blank space
  // they leave and warn in the popup.
  function checkHome() {
    checkQueued = false;
    const root = document.documentElement;
    if (!enabled || !root?.hasAttribute(homeMarker)) return;

    const main = document.querySelector("main");
    if (!main) return;
    const stray = [...main.querySelectorAll("article")]
      .some((post) => !post.closest(timelines) && !post.closest('form, [role="dialog"]'));

    if (stray) {
      straySince ||= Date.now();
      if (Date.now() - straySince < strayGraceMs) return;
      root.setAttribute(fallbackMarker, "");
      report("posts");
      return;
    }
    straySince = 0;
    if (root.hasAttribute(fallbackMarker)) return;
    if (main.querySelector(timelines)) {
      report(null);
    } else if (Date.now() - homeSince > layoutGraceMs && !main.querySelector(knownLayout)
      && document.querySelector('a[href="/home"]')) { // Signed in, so this should be Home.
      report("layout");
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
      homeBehindComposer = composerPath.test(path)
        // Opened from Home, or directly, which X draws over Home.
        && (previousPath === null || homePath.test(previousPath) || homeBehindComposer);
      previousPath = path;
    }
    const root = document.documentElement;
    if (!root) return;

    const isHome = enabled && (homePath.test(path) || homeBehindComposer);
    const wasHome = root.hasAttribute(homeMarker);
    root.toggleAttribute(onMarker, enabled);
    root.toggleAttribute(homeMarker, isHome);
    root.toggleAttribute(exploreMarker, enabled && explorePath.test(path));
    if (!isHome) root.removeAttribute(fallbackMarker);
    if (isHome && !wasHome) {
      homeSince = Date.now();
      straySince = 0;
    }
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
