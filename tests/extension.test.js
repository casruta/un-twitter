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

test('Home keeps own posts and controls while hiding foreign content', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  for (const selector of ['#own', '#own-quote > [data-testid="tweetText"]', '#self-quote-quote', '#home-link', '#composer', '#for-you', '#following']) {
    await assertVisible(page, selector);
  }
  for (const selector of ['#followed', '#recommended', '#promoted', '#reposted', '#unidentified', '#own-quote-quote']) {
    await assertHidden(page, selector);
  }
  await page.getByRole('searchbox', { name: 'Search X' }).fill('fixture search');
  await page.getByRole('textbox', { name: 'Post composer' }).fill('Unsent draft');
  assert.equal(await page.locator('#composer').inputValue(), 'Unsent draft');
  await page.locator('#followed-action').evaluate((button) => button.focus());
  assert.equal(await page.locator('#composer').evaluate((composer) => document.activeElement === composer), true);
});

test('delayed identity and SPA Home transitions never paint foreign posts', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(`${homeUrl}?delay-identity=1`);
  await assertHidden(page, '#own');
  await waitForFrames(page, 3);
  await page.locator('[data-testid="AppTabBar_Profile_Link"]').evaluate((link) => {
    link.setAttribute('href', '/alice');
  });
  await assertVisible(page, '#own');
  await page.locator('#bob-link').click();
  await assertVisible(page, '#off-home');
  await page.locator('#home-link').click();
  await assertHidden(page, '#followed');
  await waitForFrames(page, 3);
  assert.deepEqual(await page.evaluate(() => window.visibleForeignFrames), []);
});

test('tab switches, appended posts, and recycled rows are filtered', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  await page.getByRole('tab', { name: 'Following' }).click();
  assert.equal(await page.locator('#following').getAttribute('aria-selected'), 'true');
  await assertHidden(page, '#followed');
  await assertVisible(page, '#own');
  await page.locator('#feed').evaluate((feed, markup) => {
    feed.insertAdjacentHTML('beforeend', markup);
  }, post({ id: 'appended', author: 'bob' }));
  await assertHidden(page, '#appended');

  await page.locator('#feed').evaluate((feed, markup) => {
    feed.insertAdjacentHTML('beforeend', markup);
    feed.lastElementChild.style.transform = 'translateY(20px)';
  }, post({ id: 'virtualized', author: 'bob' }));
  await assertHidden(page, '#virtualized');
  assert.ok((await page.locator('#virtualized-row').boundingBox())?.height > 0);

  await page.locator('#own').evaluate((article) => {
    for (const link of article.querySelectorAll('[data-testid="User-Name"] a')) {
      link.setAttribute('href', '/bob');
      if (link.textContent === '@alice') link.textContent = '@bob';
    }
    article.querySelector('time').parentElement.setAttribute('href', '/bob/status/123');
  });
  await assertHidden(page, '#own');
  await page.reload();
  await assertVisible(page, '#own');
  await assertHidden(page, '#followed');
});

test('account switching reclassifies posts already on Home', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  await page.goto(homeUrl);
  await assertVisible(page, '#own');
  await page.locator('[data-testid="AppTabBar_Profile_Link"]').evaluate((link) => {
    link.setAttribute('href', '/bob');
  });
  await assertHidden(page, '#own');
  await assertVisible(page, '#followed');
});

test('only Home is filtered on direct URLs, in-app navigation, and browser Back', async (t) => {
  const context = await startBrowser(t);
  const page = await context.newPage();
  for (const path of ['/bob', '/search?q=test', '/messages', '/notifications', '/bob/status/123', '/homefan']) {
    await page.goto(`https://x.com${path}`);
    await assertVisible(page, '#off-home');
  }
  await page.goto('https://twitter.com/home/');
  await assertVisible(page, '#own');
  await assertHidden(page, '#followed');
  await page.locator('#direct-post-link').click();
  await assertVisible(page, '#off-home');
  await page.goBack();
  await assertVisible(page, '#own');
  await assertHidden(page, '#followed');
  await page.goForward();
  await assertVisible(page, '#off-home');
});

test('a composer opened from Home keeps the timeline filtered', async (t) => {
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
  await page.goto('https://x.com/compose/post');
  await assertVisible(page, '#off-home');
});

test('popup toggles existing tabs and persists across reloads', async (t) => {
  const context = await startBrowser(t);
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto(homeUrl);
  await second.goto(homeUrl);
  await assertHidden(first, '#followed');
  await assertHidden(second, '#followed');

  const popup = await findPopup(context);
  const toggle = popup.getByRole('checkbox', { name: 'Hide Home timeline posts' });
  const readyToggle = toggle.and(popup.locator(':enabled'));
  await readyToggle.waitFor();
  assert.equal(await toggle.isChecked(), true);
  await toggle.uncheck();
  await assertVisible(first, '#followed');
  await assertVisible(second, '#followed');
  await first.reload();
  await assertVisible(first, '#followed');
  await popup.reload();
  await readyToggle.waitFor();
  assert.equal(await toggle.isChecked(), false);

  await toggle.check();
  await assertHidden(first, '#followed');
  await assertHidden(second, '#followed');
});
