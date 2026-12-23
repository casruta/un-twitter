// Synthetic X pages. They copy the parts of X's markup the extension relies on:
// test IDs, timeline labels, links and the sidebar layout. Accounts are
// fictional. X has two web apps: ?app=new serves a copy of the newer one, which
// has no test IDs. ?lang=es serves the older one with translated labels.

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

const newsStories = ['news-1', 'news-2'];

const sidebar = (lang) => `
  <div data-testid="sidebarColumn">
    <div id="sidebar-stack">
      <form role="search" id="sidebar-search"><input type="search" aria-label="Search X"></form>
      <div id="live-box"><h2>Live on X</h2><a href="/explorecanada">Explore Canada</a></div>
      <div id="news-box"><div data-testid="news_sidebar">
        <h2 id="news-heading">Today’s News</h2>
        ${newsStories.map((id) => `<div data-testid="news_sidebar_article_${id}" id="${id}">Story ${id}</div>`).join('')}
      </div></div>
      <div id="trends-box">
        <section aria-labelledby="trends-heading">
          <h2 id="trends-heading">What’s happening</h2>
          <div aria-label="${lang === 'es' ? 'Cronología: Tendencias' : 'Timeline: Trending now'}">${trends.map(trend).join('')}</div>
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

function homeMarkup(renamed, lang) {
  const label = renamed ? 'aria-label="Feed"'
    : lang === 'es' ? 'aria-label="Cronología: Tu cronología de inicio"'
      : 'aria-label="Timeline: Your Home Timeline"';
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
          <div ${label}>
            <div id="feed" style="position: relative; min-height: 4000px">${homeTimeline.map((item) => post(item, { renamed })).join('')}</div>
          </div>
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

// The newer app. Timelines are a labelled section with a list of numbered rows.
export function newPost({ id, author, quote }, index = 0) {
  const quoteCard = quote ? `
    <div role="link" id="${id}-quote" data-slot="embedded-tweet-frame">
      <a href="/${quote}/status/456"></a><article>Quoted words from ${quote}</article>
    </div>` : '';
  return `
    <li data-index="${index}" id="${id}-row">
      <div role="link" data-href="/${author}/status/123">
        <article id="${id}">
          <a href="/${author}">@${author}</a> <a href="/search?q=%23tag">#tag</a>
          <div>${id} post text</div>${quoteCard}
          <button type="button" id="${id}-action" data-engagement-action="like">Like</button>
        </article>
      </div>
    </li>`;
}

const newTimeline = (heading, rows) => `
  <section aria-labelledby="timeline-heading">
    <h2 id="timeline-heading">${heading}</h2>
    <div style="overflow-anchor: none"><ul id="feed">${rows}</ul></div>
    <div id="feed-loader" role="status">Loading</div>
  </section>`;

const newHomeMarkup = `
  <div>
    <header data-page-header>
      <section id="live-bar"><ul><li data-index="0">Live now</li></ul></section>
      <div role="tablist">
        <button role="tab" id="for-you" data-pinned-timeline="for-you">For You</button>
        <button role="tab" id="following" data-pinned-timeline="following">Following</button>
      </div>
    </header>
    <div data-media-upload-dropzone><form>
      <label for="composer">Post composer</label>
      <textarea id="composer"></textarea>
      <article id="composer-preview">Post being quoted</article>
    </form></div>
    <div>${newTimeline('Home', homeTimeline.map(newPost).join(''))}</div>
  </div>`;

const newExploreMarkup = `
  <div>
    <form role="search"><input type="search" aria-label="Search query" id="explore-search"></form>
    ${newTimeline('Explore', `
      <li data-index="0" id="explore-news"><a href="/i/trending/1">A story</a></li>
      ${trends.map((id, index) => `
        <li data-index="${index + 1}" id="explore-${id}"><a href="/search?q=${id}">#${id}</a></li>`).join('')}
      <li data-index="8" id="explore-person"><div data-href="/erin"><span class="x-avatar"></span>@erin <a href="/search?q=%23tea">#tea</a></div></li>
      ${newPost({ id: 'explore-post', author: 'bob' }, 9)}`)}
  </div>`;

const newOtherMarkup = `
  <div>${newTimeline('Bob’s posts', newPost({ id: 'off-home', author: 'bob', quote: 'cecile' }))}</div>`;

const newSidebar = `
  <aside><div><div id="sidebar-stack">
    <form role="search" id="sidebar-search"><input type="search" aria-label="Search X"></form>
    <section id="search-filters"><h2>Search filters</h2><a href="/search-advanced">Advanced search</a></section>
    <section id="relevant-people"><h2>Relevant people</h2><div>@bob likes <a href="/search?q=%23tea">#tea</a> and <a href="/explorecanada">@explorecanada</a></div></section>
    <section id="news-box"><h2 id="news-heading">Today’s News</h2>
      ${newsStories.map((id) => `<a href="/i/trending/${id}" id="${id}">Story ${id}</a>`).join('')}
    </section>
    <section id="trends-box"><h2 id="trends-heading">What’s happening</h2>
      ${trends.map((id) => `<a href="/search?q=${id}" id="${id}">#${id}</a>`).join('')}
      <a href="/explore" id="trends-more">Show more</a>
    </section>
    <section id="who-to-follow"><h2>Who to follow</h2>
      <div data-who-to-follow id="suggested-user">@erin</div>
      <a href="/i/connect_people">Show more</a>
    </section>
    <nav aria-label="Footer" id="footer"><a href="/tos">Terms of Service</a></nav>
  </div></div></aside>`;

export function fixture(route) {
  const renamed = route.searchParams.has('renamed');
  const newApp = route.searchParams.get('app') === 'new';
  const lang = route.searchParams.get('lang') ?? 'en';
  return `<!doctype html>
    <html lang="${lang}">
    <head>
      <meta charset="utf-8">
      <title>X test fixture</title>
      <script>
        window.visibleHiddenFrames = [];
        function recordFrame() {
          if (/^\\/(home|compose)\\b/.test(location.pathname)) {
            for (const id of ['own', 'followed', 'appended', 'trend-1', 'news-1']) {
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
      ${newApp ? newSidebar : sidebar(lang)}
      <script>
        const home = ${JSON.stringify(newApp ? newHomeMarkup : homeMarkup(renamed, lang))};
        const explore = ${JSON.stringify(newApp ? newExploreMarkup : exploreMarkup)};
        const other = ${JSON.stringify(newApp ? newOtherMarkup : otherMarkup)};
        const primary = document.querySelector('#main');
        const isHome = () => ['/home', '/home/'].includes(location.pathname);
        const isExplore = () => location.pathname.startsWith('/explore');
        let following = false;

        function render() {
          if (location.pathname.startsWith('/compose/post')) {
            // X draws the composer over the page behind it, or over Home.
            if (!document.querySelector('#feed')) primary.innerHTML = home;
            return;
          }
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
