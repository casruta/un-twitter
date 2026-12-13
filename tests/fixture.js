export const mixedTimeline = [
  { id: 'own', author: 'alice' },
  { id: 'followed', author: 'bob' },
  { id: 'recommended', author: 'cecile' },
  { id: 'promoted', author: 'alice', promoted: true },
  { id: 'reposted', author: 'bob', reposted: true },
  { id: 'own-quote', author: 'alice', quote: 'bob' },
  { id: 'self-quote', author: 'alice', quote: 'alice', wrapQuote: true },
  { id: 'unidentified', quote: 'alice' },
];

export function post({ id, author, promoted, reposted, quote, wrapQuote }) {
  const authorInfo = (handle) => handle ? `
    <div data-testid="User-Name">
      <a href="/${handle}">Same display name</a>
      <a href="/${handle}">@${handle}</a>
    </div>` : '';
  const quoteCard = quote ? `
    <div role="link" tabindex="0" id="${id}-quote">
      ${authorInfo(quote)}
      <div data-testid="tweetText">Quoted words from ${quote}</div>
    </div>` : '';
  return `
    <div data-testid="cellInnerDiv" id="${id}-row">
      <div ${promoted ? 'data-testid="placementTracking"' : ''}>
        <article data-testid="tweet" id="${id}">
          ${reposted ? '<div data-testid="socialContext">You reposted</div>' : ''}
          ${authorInfo(author)}
          <div data-testid="tweetText">${id} post text</div>
          ${author ? `<a href="/${author}/status/123"><time>Now</time></a>` : ''}
          ${wrapQuote ? `<div data-testid="quoteTweet">${quoteCard}</div>` : quoteCard}
          <button type="button" id="${id}-action">Like</button>
        </article>
      </div>
    </div>`;
}

export function fixture(route) {
  const delayIdentity = route.searchParams.has('delay-identity');
  const home = `
    <div data-testid="primaryColumn">
      <div role="tablist">
        <button role="tab" id="for-you">For You</button>
        <button role="tab" id="following">Following</button>
      </div>
      <label for="composer">Post composer</label>
      <textarea id="composer" data-testid="tweetTextarea_0"></textarea>
      <section aria-label="Home timeline"><div id="feed" aria-label="Timeline: Home Timeline"></div></section>
    </div>`;
  return `<!doctype html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>X timeline test fixture</title>
      <script>
        window.visibleForeignFrames = [];
        function recordFrame() {
          for (const id of ['followed', 'recommended', 'appended', 'own-quote-quote']) {
            const element = document.getElementById(id);
            if (element?.getClientRects().length && getComputedStyle(element).visibility === 'visible') {
              window.visibleForeignFrames.push(id);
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
          <a href="/bob" id="bob-link">Bob's profile</a>
          <a href="/search?q=test" id="search-link">Search results</a>
          <a href="/messages" id="messages-link">Messages</a>
          <a href="/notifications" id="notifications-link">Notifications</a>
          <a href="/bob/status/123" id="direct-post-link">Individual post</a>
          <a data-testid="AppTabBar_Profile_Link" ${delayIdentity ? '' : 'href="/alice"'}>Profile</a>
        </nav>
      </header>
      <main id="main"></main>
      <aside aria-label="Search"><input type="search" aria-label="Search X"></aside>
      <script>
        const homeMarkup = ${JSON.stringify(home)};
        const initialPosts = ${JSON.stringify(mixedTimeline.map(post).join(''))};
        const primary = document.querySelector('#main');
        let following = false;
        const isHome = () => ['/home', '/home/'].includes(location.pathname);
        const postLink = ${JSON.stringify(post({ id: 'off-home', author: 'bob' }))};

        function render() {
          if (!isHome()) {
            primary.innerHTML = '<div data-testid="primaryColumn">' + postLink + '</div>';
            return;
          }
          primary.innerHTML = homeMarkup;
          document.querySelector('#feed').innerHTML = initialPosts;
          document.querySelector('#for-you').setAttribute('aria-selected', !following);
          document.querySelector('#following').setAttribute('aria-selected', following);
          document.querySelector('#for-you').onclick = () => { following = false; render(); };
          document.querySelector('#following').onclick = () => { following = true; render(); };
        }

        for (const link of document.querySelectorAll('nav a[id]')) {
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
