// Synthetic X pages. They copy the parts of X's markup the extension relies on:
// test IDs, timeline labels and the sidebar layout. Accounts are fictional.

export const homeTimeline = [
  { id: 'own', author: 'alice' },
  { id: 'followed', author: 'bob' },
  { id: 'recommended', author: 'cecile' },
  { id: 'promoted', author: 'dana', promoted: true },
  { id: 'quoted', author: 'bob', quote: 'cecile' },
];

export const trends = ['trend-1', 'trend-2', 'trend-3'];

export function post({ id, author, promoted, quote }, { renamed = false } = {}) {
  const cell = renamed ? '' : 'data-testid="cellInnerDiv"';
  const tweet = renamed ? '' : 'data-testid="tweet"';
  const quoteCard = quote ? `
    <a href="/${quote}/status/456" id="${id}-quote">
      <article><div data-testid="User-Name"><span>@${quote}</span></div>
      <div data-testid="tweetText">Quoted words from ${quote}</div></article>
    </a>` : '';
  return `
    <div ${cell} id="${id}-row">
      <div ${promoted ? 'data-testid="placementTracking"' : ''}>
        <article ${tweet} id="${id}">
          <div data-testid="User-Name"><a href="/${author}">@${author}</a></div>
          <div data-testid="tweetText">${id} post text</div>
          ${quoteCard}
          <button type="button" id="${id}-action">Like</button>
        </article>
      </div>
    </div>`;
}

export function trend(id) {
  return `
    <div data-testid="cellInnerDiv" id="${id}-row">
      <div data-testid="trend" role="link" tabindex="0" id="${id}">
        <span>Trending in Canada</span><span>#${id}</span>
      </div>
    </div>`;
}

const sidebar = `
  <div data-testid="sidebarColumn">
    <div id="sidebar-stack">
      <form role="search" id="sidebar-search"><input type="search" aria-label="Search X"></form>
      <div id="trends-box">
        <section aria-labelledby="trends-heading">
          <h2 id="trends-heading">What’s happening</h2>
          <div aria-label="Timeline: Trending now">${trends.map(trend).join('')}</div>
          <a href="/explore/tabs/for-you" id="trends-more">Show more</a>
        </section>
      </div>
      <aside aria-label="Who to follow" id="who-to-follow">
        <h2>Who to follow</h2>
        <div data-testid="UserCell" id="suggested-user">@erin</div>
      </aside>
      <nav aria-label="Footer" id="footer"><a href="/tos">Terms of Service</a></nav>
    </div>
  </div>`;

function homeMarkup(renamed) {
  const label = renamed ? 'aria-label="Feed"' : 'aria-label="Timeline: Your Home Timeline"';
  return `
    <div data-testid="primaryColumn">
      <div aria-label="Home timeline">
        <div role="tablist">
          <button role="tab" id="for-you">For You</button>
          <button role="tab" id="following">Following</button>
        </div>
        <label for="composer">Post composer</label>
        <textarea id="composer" data-testid="tweetTextarea_0"></textarea>
        <section aria-labelledby="home-heading">
          <h1 id="home-heading">Your Home Timeline</h1>
          <div id="feed" ${label}>${homeTimeline.map((item) => post(item, { renamed })).join('')}</div>
        </section>
      </div>
    </div>`;
}

const exploreMarkup = `
  <div data-testid="primaryColumn">
    <input type="search" aria-label="Search query" id="explore-search">
    <div aria-label="Timeline: Explore">
      ${trends.map((id) => trend(`explore-${id}`)).join('')}
      ${post({ id: 'explore-post', author: 'bob' })}
    </div>
  </div>`;

const otherMarkup = `
  <div data-testid="primaryColumn">
    <div aria-label="Timeline: Bob’s posts">${post({ id: 'off-home', author: 'bob', quote: 'cecile' })}</div>
  </div>`;

export function fixture(route) {
  const renamed = route.searchParams.has('renamed');
  return `<!doctype html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>X test fixture</title>
      <script>
        window.visibleHiddenFrames = [];
        function recordFrame() {
          if (['/home', '/home/', '/compose/post'].includes(location.pathname)) {
            for (const id of ['own', 'followed', 'appended', 'trend-1']) {
              const element = document.getElementById(id);
              if (element?.getClientRects().length && getComputedStyle(element).visibility === 'visible') {
                window.visibleHiddenFrames.push(id);
              }
            }
          }
          requestAnimationFrame(recordFrame);
        }
        requestAnimationFrame(recordFrame);
      </script>
    </head>
    <body>
      <header>
        <nav aria-label="Primary">
          <a href="/home" id="home-link">Home</a>
          <a href="/explore" id="explore-link" data-testid="AppTabBar_Explore_Link">Explore</a>
          <a href="/bob" id="bob-link">Bob's profile</a>
          <a href="/search?q=test" id="search-link">Search results</a>
          <a href="/messages" id="messages-link">Messages</a>
          <a href="/notifications" id="notifications-link">Notifications</a>
          <a href="/bob/status/123" id="direct-post-link">Individual post</a>
          <a data-testid="AppTabBar_Profile_Link" href="/alice">Profile</a>
        </nav>
      </header>
      <main id="main"></main>
      ${sidebar}
      <script>
        const home = ${JSON.stringify(homeMarkup(renamed))};
        const explore = ${JSON.stringify(exploreMarkup)};
        const other = ${JSON.stringify(otherMarkup)};
        const primary = document.querySelector('#main');
        const isHome = () => ['/home', '/home/'].includes(location.pathname);
        const isExplore = () => location.pathname.startsWith('/explore');
        let following = false;

        function render() {
          if (location.pathname === '/compose/post' && document.querySelector('#feed')) return;
          if (isExplore()) {
            primary.innerHTML = explore;
            return;
          }
          if (!isHome()) {
            primary.innerHTML = other;
            return;
          }
          primary.innerHTML = home;
          document.querySelector('#for-you').setAttribute('aria-selected', !following);
          document.querySelector('#following').setAttribute('aria-selected', following);
          document.querySelector('#for-you').onclick = () => { following = false; render(); };
          document.querySelector('#following').onclick = () => { following = true; render(); };
        }

        for (const link of document.querySelectorAll('nav[aria-label="Primary"] a[id]')) {
          link.addEventListener('click', (event) => {
            event.preventDefault();
            history.pushState({}, '', link.getAttribute('href'));
            render();
          });
        }
        window.addEventListener('popstate', render);
        render();
      </script>
    </body>
    </html>`;
}
