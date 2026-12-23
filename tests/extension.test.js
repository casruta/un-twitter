import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { fixture, post } from './fixture.js';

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
const sidebarTrends = ['#trend-1', '#trend-2', '#trend-3', '#trends-heading', '#trends-more'];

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

  await page.goto(homeUrl);
  await assertHidden(page, '#followed');
  await popup.getByRole('alert').waitFor({ state: 'hidden' });
});
