/* Hina Insight: first-visit language redirect (ko page -> en/ja counterpart).
   Runs once per browser: any visit to a ko/en/ja entry page sets the flag,
   so manual language choices and later visits are never overridden. */
(function () {
  try {
    var KEY = 'hina-lang-visited-v1';
    var pageLang = (document.documentElement.getAttribute('lang') || '').toLowerCase().slice(0, 2);
    var visited = null;
    try { visited = window.localStorage.getItem(KEY); } catch (e) {}
    function mark() { try { window.localStorage.setItem(KEY, '1'); } catch (e) {} }

    /* Only the Korean edition redirects; en/ja editions just record the visit. */
    if (pageLang !== 'ko') { mark(); return; }
    if (visited) return;

    /* Explicit language in the URL wins. */
    if (/[?&]lang=/.test(window.location.search)) { mark(); return; }

    /* Internal navigation means the visitor already chose a language. */
    if (document.referrer) {
      try {
        if (new URL(document.referrer).origin === window.location.origin) { mark(); return; }
      } catch (e) {}
    }

    /* Never bounce crawlers (indexing stays on the canonical ko page). */
    if (/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless/i.test(navigator.userAgent || '')) return;

    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    var target = 'en'; /* fallback matches market-dock.js: non-ko/ja -> en */
    for (var i = 0; i < langs.length; i++) {
      var p = String(langs[i]).toLowerCase().slice(0, 2);
      if (p === 'ko' || p === 'en' || p === 'ja') { target = p; break; }
    }
    mark();
    if (target !== 'ko') {
      window.location.replace(target + '/' + window.location.search + window.location.hash);
    }
  } catch (e) { /* never break the page for a redirect */ }
})();
