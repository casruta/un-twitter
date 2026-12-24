import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { fixture, newPost, post } from './fixture.js';

const extensionPath = fileURLToPath(new URL('../extension', import.meta.url));
const homeUrl = 'https://x.com/home';
const timeout = 5000;

async function startBrowser(t) {
  const directory = await mkdtemp(join(tmpdir(), 'un-twitter-chromium-'));
  let context;
  t.after(async () => {
    try {
      await context?.close();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  context = await chromium.launchPersistentContext(directory, {
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });
  context.setDefaultTimeout(timeout);
  await context.route(/^https:\/\/(x\.com|twitter\.com)\//, async (route) => {
    if (route.request().resourceType() !== 'document') {
      await route.abort();
      return;
    }
    await route.fulfill({
      contentType: 'text/html',
      body: fixture(new URL(route.request().url())),
    });
  });
  return context;
}

async function assertVisible(page, selector) {
  await page.locator(selector).waitFor({ state: 'visible' });
}

async function assertHidden(page, selector) {
  const element = page.locator(selector);
  await element.waitFor({ state: 'attached' });
  await element.waitFor({ state: 'hidden' });
}

async function waitForFrames(page, count) {
  await page.evaluate((remaining) => new Promise((resolve) => {
    function next() {
      remaining -= 1;
      if (remaining === 0) resolve();
      else requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  }), count);
}

async function findPopup(context) {
  const manager = await context.newPage();
  await manager.goto('chrome://extensions/');
  const item = manager.locator('extensions-item');
  await item.waitFor({ state: 'attached' });
  const id = await item.getAttribute('id');
  assert.match(id, /^[a-p]{32}$/);
  await manager.close();
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  return popup;
}

const homePosts = ['#own', '#followed', '#recommended', '#promoted', '#quoted'];
const sidebarTrends = ['#trend-1', '#trend-2', '#trend-3', '#trends-heading', '#trends-more', '#news-1', '#news-heading'];

// Hidden posts must not leave blank space to scroll through.
async function assertNoBlankSpace(page) {
  const height = await page.locator('#feed').evaluate((feed) => {
    let shown = feed.getBoundingClientRect().height;
    for (let box = feed; box; box = box.parentElement) {
      if (getComputedStyle(box).overflow === 'clip') shown = Math.min(shown, box.getBoundingClientRect().height);
    }
    return shown;
  });
  assert.equal(height, 0);
}

test('Home hides every timeline post and keeps the tabs, composer and navigation', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  for (const selector of homePosts) await assertHidden(page, selector);
  for (const selector of ['#home-link', '#explore-link', '#composer', '#for-you', '#following']) {
    await assertVisible(page, selector);
  }
  await page.getByRole('textbox', { name: 'Post composer' }).fill('Unsent draft');
  assert.equal(await page.locator('#composer').inputValue(), 'Unsent draft');
  await page.locator('#followed-action').evaluate((button) => button.focus());
  assert.equal(await page.locator('#composer').evaluate((composer) => document.activeElement === composer), true);
  await waitForFrames(page, 3);
  assert.deepEqual(await page.evaluate(() => window.visibleHiddenFrames), []);
});

test('trending topics are hidden in the sidebar while search, Who to follow and links stay', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  for (const url of [homeUrl, 'https://x.com/bob']) {
    await page.goto(url);
    for (const selector of sidebarTrends) await assertHidden(page, selector);
    for (const selector of ['#sidebar-search input', '#who-to-follow', '#suggested-user', '#footer']) {
      await assertVisible(page, selector);
    }
  }
  await page.getByRole('searchbox', { name: 'Search X' }).fill('fixture search');
  assert.equal(await page.getByRole('searchbox', { name: 'Search X' }).inputValue(), 'fixture search');
});

test('Explore keeps its search and posts and hides only trending topics', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto('https://x.com/explore');
  for (const selector of ['#explore-trend-1', '#explore-trend-2', '#explore-trend-3']) {
    await assertHidden(page, selector);
  }
  for (const selector of ['#explore-search', '#explore-post', '#explore-link']) {
    await assertVisible(page, selector);
  }
});

test('the rest of X is untouched, and returning to Home hides the timeline again', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  for (const path of ['/bob', '/search?q=test', '/messages', '/notifications', '/bob/status/123', '/homefan']) {
    await page.goto(`https://x.com${path}`);
    await assertVisible(page, '#off-home');
    await assertVisible(page, '#off-home-quote');
  }
  await page.goto('https://twitter.com/home/');
  await assertHidden(page, '#followed');
  await page.locator('#direct-post-link').click();
  await assertVisible(page, '#off-home');
  await page.goBack();
  await assertHidden(page, '#followed');
  await page.goForward();
  await assertVisible(page, '#off-home');
  await page.locator('#home-link').click();
  await assertHidden(page, '#followed');
  await waitForFrames(page, 3);
  assert.deepEqual(await page.evaluate(() => window.visibleHiddenFrames), []);
});

test('tab switches and newly loaded posts stay hidden', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  await page.getByRole('tab', { name: 'Following' }).click();
  assert.equal(await page.locator('#following').getAttribute('aria-selected'), 'true');
  await assertHidden(page, '#followed');
  await page.locator('#feed').evaluate((feed, markup) => {
    feed.insertAdjacentHTML('beforeend', markup);
  }, post({ id: 'appended', author: 'bob' }));
  await assertHidden(page, '#appended');
  await waitForFrames(page, 3);
  assert.deepEqual(await page.evaluate(() => window.visibleHiddenFrames), []);
});

test('a composer opened from Home keeps the timeline hidden', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  await assertHidden(page, '#followed');
  await page.evaluate(() => {
    history.pushState({}, '', '/compose/post');
  });
  await waitForFrames(page, 3);
  await assertHidden(page, '#followed');
  await assertVisible(page, '#composer');
  await page.goBack();
  await assertHidden(page, '#followed');
});

test('popup toggles open tabs and the setting persists', async (t) => {
  const context = await startBrowser(t);
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto(homeUrl);
  await second.goto('https://x.com/bob');
  await assertHidden(first, '#followed');
  await assertHidden(second, '#trend-1');

  const popup = await findPopup(context);
  const toggle = popup.getByRole('checkbox', { name: 'Hide timeline and trending' });
  const readyToggle = toggle.and(popup.locator(':enabled'));
  await readyToggle.waitFor();
  assert.equal(await toggle.isChecked(), true);
  await toggle.uncheck();
  await assertVisible(first, '#followed');
  await assertVisible(first, '#trend-1');
  await assertVisible(second, '#trend-1');
  await first.reload();
  await assertVisible(first, '#followed');
  await popup.reload();
  await readyToggle.waitFor();
  assert.equal(await toggle.isChecked(), false);

  await toggle.check();
  await assertHidden(first, '#followed');
  await assertHidden(second, '#trend-1');
});

test('if X renames its markers, Home posts stay hidden and the popup warns', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(`${homeUrl}?renamed=1`);
  for (const selector of homePosts) await assertHidden(page, selector);
  await assertVisible(page, '#composer');

  const popup = await findPopup(context);
  await popup.getByRole('alert').waitFor({ state: 'visible' });
  assert.match(await popup.getByRole('alert').textContent(), /changed its Home page/);

  // With hiding off, nothing is hidden, so the warning would be wrong.
  await popup.getByRole('checkbox').click();
  await popup.getByText('X is shown as usual.').waitFor();
  await popup.getByRole('alert').waitFor({ state: 'hidden' });
  await popup.reload();
  await popup.getByText('X is shown as usual.').waitFor();
  await popup.getByRole('alert').waitFor({ state: 'hidden' });
  await popup.getByRole('checkbox').click();
  await popup.getByRole('alert').waitFor({ state: 'visible' });

  await page.goto(homeUrl);
  await assertHidden(page, '#followed');
  await popup.getByRole('alert').waitFor({ state: 'hidden' });
});

test('Home in another language hides the timeline without leaving blank space', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  for (const query of ['', '?lang=es']) {
    await page.goto(`${homeUrl}${query}`);
    for (const selector of [...homePosts, ...sidebarTrends]) await assertHidden(page, selector);
    await assertVisible(page, '#composer');
    await assertNoBlankSpace(page);
  }
});

test('a composer opened directly, or its drafts screen, keeps the timeline hidden', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  for (const query of ['?lang=es', '?app=new']) {
    await page.goto(`https://x.com/compose/post${query}`);
    await assertHidden(page, '#followed');
    await page.evaluate(() => history.pushState({}, '', '/compose/post/unsent/drafts'));
    await waitForFrames(page, 3);
    await assertHidden(page, '#followed');
  }
});

test('X’s newer app: Home hides posts and trends, and everything else stays', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(`${homeUrl}?app=new`);
  for (const selector of [...homePosts, ...sidebarTrends]) await assertHidden(page, selector);
  for (const selector of [
    '#for-you', '#following', '#composer', '#composer-preview', '#live-bar', '#sidebar-search',
    '#search-filters', '#relevant-people', '#who-to-follow', '#suggested-user', '#footer',
  ]) {
    await assertVisible(page, selector);
  }
  await assertNoBlankSpace(page);
  await page.locator('#feed').evaluate((feed, markup) => {
    feed.insertAdjacentHTML('beforeend', markup);
  }, newPost({ id: 'appended', author: 'bob' }, 5));
  await assertHidden(page, '#appended');
  // A dialog with its own address, such as Settings, is drawn over Home.
  await page.evaluate(() => history.pushState({}, '', '/settings/account'));
  await waitForFrames(page, 3);
  await assertHidden(page, '#followed');
  assert.deepEqual(await page.evaluate(() => window.visibleHiddenFrames), []);

  const popup = await findPopup(context);
  await popup.locator('#enabled:enabled').waitFor();
  assert.equal(await popup.locator('#warning').isHidden(), true);
});

test('X’s newer app: other pages keep their posts, and Explore hides only trends', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto('https://x.com/bob?app=new');
  await assertVisible(page, '#off-home');
  await assertVisible(page, '#off-home-quote');
  await assertHidden(page, '#trend-1');
  await page.goto('https://x.com/explore?app=new');
  for (const selector of ['#explore-news', '#explore-trend-1', '#explore-trend-2', '#explore-trend-3']) {
    await assertHidden(page, selector);
  }
  await assertVisible(page, '#explore-search');
  await assertVisible(page, '#explore-post');
});

test('X’s newer app: the switch, page changes and the menu work as on the older app', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(`${homeUrl}?app=new`);
  await assertHidden(page, '#followed');
  await assertHidden(page, '#trend-1');

  for (const link of ['#notifications-link', '#messages-link', '#bob-link', '#direct-post-link']) {
    await page.locator(link).click();
    await assertVisible(page, '#off-home');
    await assertVisible(page, '#explore-link');
    await assertVisible(page, '#who-to-follow');
    await page.goBack();
    await assertHidden(page, '#followed');
    await assertVisible(page, '#composer');
  }
  await page.locator('#explore-link').click();
  await assertVisible(page, '#explore-post');
  await page.locator('#home-link').click();
  await assertHidden(page, '#followed');
  assert.deepEqual(await page.evaluate(() => window.visibleHiddenFrames), []);

  const popup = await findPopup(context);
  const toggle = popup.getByRole('checkbox', { name: 'Hide timeline and trending' });
  await toggle.and(popup.locator(':enabled')).waitFor();
  await toggle.uncheck();
  await assertVisible(page, '#followed');
  await assertVisible(page, '#trend-1');
  await toggle.check();
  await assertHidden(page, '#followed');
  await assertHidden(page, '#trend-1');
});

// Everything Un Twitter is allowed to change on each page: the Home timeline
// and trending topics. Anything else must look the same with hiding on and off.
const allowedChanges = [
  '#feed', 'section:has(> div > #feed)', '#trends-box', '#news-box',
  '[data-testid="cellInnerDiv"]:has([data-testid="trend"])', '[id^="explore-trend-"]', '#explore-news',
].join(', ');
const comparedPages = [
  ...['/home', '/home?lang=es', '/explore', '/bob', '/notifications', '/messages', '/bob/status/123', '/search?q=test'],
  ...['/home?app=new', '/explore?app=new', '/bob?app=new', '/notifications?app=new', '/messages?app=new'],
];

async function pageState(page, url) {
  await page.goto(`https://x.com${url}`);
  await page.locator('main *').first().waitFor({ state: 'attached' });
  await waitForFrames(page, 3);
  return page.evaluate((allowed) => {
    const state = {};
    const path = (element) => {
      const parts = [];
      for (let node = element; node && node !== document.body; node = node.parentElement) {
        parts.unshift(`${node.tagName}${node.id ? `#${node.id}` : ''}:${[...node.parentElement.children].indexOf(node)}`);
      }
      return parts.join('>');
    };
    for (const element of document.body.querySelectorAll('*')) {
      if (element.closest('script') || element.closest(allowed)) continue;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible = element.getClientRects().length > 0 && style.visibility === 'visible';
      // Blocks that hold the timeline or trends get shorter, but must stay shown.
      const size = element.querySelector(allowed) ? '' : `${Math.round(box.width)}x${Math.round(box.height)}`;
      state[path(element)] = `${visible} ${style.display} ${style.opacity} ${size}`;
    }
    return state;
  }, allowedChanges);
}

test('nothing outside Home timeline posts and trending changes when hiding is on', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  const withHiding = {};
  for (const url of comparedPages) withHiding[url] = await pageState(page, url);
  // Make sure the two states really differ, so the comparison means something.
  await page.goto(homeUrl);
  await assertHidden(page, '#followed');
  await assertHidden(page, '#trend-1');

  const popup = await findPopup(context);
  const toggle = popup.getByRole('checkbox', { name: 'Hide timeline and trending' });
  await toggle.and(popup.locator(':enabled')).waitFor();
  await toggle.uncheck();
  await toggle.and(popup.locator(':enabled')).waitFor();

  for (const url of comparedPages) {
    const withoutHiding = await pageState(page, url);
    const changed = Object.keys(withoutHiding)
      .filter((key) => withoutHiding[key] !== withHiding[url][key])
      .map((key) => `${key}: ${withHiding[url][key]} → ${withoutHiding[key]}`);
    assert.deepEqual(changed, [], `${url} changed outside the timeline and trends`);
    assert.deepEqual(Object.keys(withoutHiding).sort(), Object.keys(withHiding[url]).sort(), `${url} gained or lost elements`);
  }
  await page.goto(homeUrl);
  await assertVisible(page, '#followed');
  await assertVisible(page, '#trend-1');
});

test('while the sidebar loads, and with a post open in a dialog, only posts and trends hide', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  // X draws the trends before search, Who to follow and the footer arrive.
  await page.locator('#sidebar-stack').evaluate((stack) => {
    for (const part of stack.querySelectorAll('form, aside, nav')) part.remove();
  });
  await waitForFrames(page, 3);
  for (const selector of ['#sidebar-stack', '#live-box']) await assertVisible(page, selector);
  await assertHidden(page, '#trends-heading');

  // A post opened from Home, such as a photo or a reply, is drawn in a dialog.
  await page.locator('main').evaluate((main) => {
    main.insertAdjacentHTML('beforeend', '<div role="dialog"><article id="dialog-post">Opened post</article></div>');
  });
  await waitForFrames(page, 3);
  await assertVisible(page, '#dialog-post');
  await assertHidden(page, '#followed');
  await page.waitForTimeout(2500);
  const popup = await findPopup(context);
  await popup.locator('#enabled:enabled').waitFor();
  assert.equal(await popup.locator('#warning').isHidden(), true);
});
