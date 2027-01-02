/* Hina Insight: keep the chosen language (ko/en/ja) across the whole site.
   Priority: explicit language in the URL (?lang=, /en/ or /ja/ path,
   markets-en/-ja) wins and updates the choice; entering from outside
   the site (e.g. Google search, or no internal referrer) applies the
   browser language over the stored choice and updates it; moving
   around inside the site keeps the stored manual choice. Pages with a counterpart in the chosen language redirect
   there; pages without one (country-specific blog posts, ko-only tools)
   stay put and only their common UI links/labels follow the choice.
   Crawlers are never bounced and nothing is stored for them. */
(function () {
  'use strict';
  var KEY = 'hina-market-lang';
  var VISITED = 'hina-lang-visited-v1';
  /* web-tools sections that exist in ko + en + ja */
  var TRI = ['about', 'blog', 'card-deduction-limit-calculator',
    'cbm-landed-cost-calculator', 'compound-growth-calculator', 'contact',
    'disclaimer', 'dsr-mortgage-calculator', 'image-compressor',
    'indemnity-insurance-premium-calculator', 'isa-pension-tax-calculator',
    'loan-interest-calculator', 'market-chart',
    'national-pension-premium-calculator', 'pdf-merge-compress', 'privacy',
    'qr-code-generator', 'refinance-breakeven-calculator',
    'rent-tax-credit-calculator', 'stock-average-calculator',
    'stock-dividend-calculator', 'toolkits', 'us-stock-tax-calculator',
    'year-end-tax-calculator'];
  var EN_ONLY = ['car-registration-fees-calculator', 'tax-refund-calculator'];
  var JA_ONLY = ['car-tax-japan-calculator', 'furusato-nozei-calculator'];

  function ok(v) { return v === 'ko' || v === 'en' || v === 'ja'; }
  function norm(p) {
    p = String(p || '/');
    if (p.slice(-10) === 'index.html') p = p.slice(0, -10);
    if (p.charAt(p.length - 1) !== '/' && p.indexOf('.html') === -1) p += '/';
    return p;
  }
  /* Counterpart of a path in language L, or null when none exists. */
  function counterpart(path, L) {
    var p = norm(path);
    if (p === '/' || p === '/en/' || p === '/ja/') {
      return L === 'ko' ? '/' : '/' + L + '/'; /* home pages */
    }
    if (p === '/markets.html' || p === '/markets-en.html' || p === '/markets-ja.html') {
      return (L === 'en' ? '/markets-en.html' : L === 'ja' ? '/markets-ja.html' : '/markets.html') + '?lang=' + L;
    }
    if (p === '/market-live.html') return '/market-live.html?lang=' + L;
    if (p === '/web-tools/' || p === '/web-tools/en/' || p === '/web-tools/ja/') {
      return L === 'ko' ? '/web-tools/' : '/web-tools/' + L + '/';
    }
    var m = p.match(/^\/web-tools\/([a-z0-9-]+)\/(en\/|ja\/)?$/);
    if (m) {
      var seg = m[1];
      if (TRI.indexOf(seg) > -1) {
        return '/web-tools/' + seg + '/' + (L === 'ko' ? '' : L + '/');
      }
      if (EN_ONLY.indexOf(seg) > -1) return L === 'en' ? '/web-tools/' + seg + '/en/' : null;
      if (JA_ONLY.indexOf(seg) > -1) return L === 'ja' ? '/web-tools/' + seg + '/ja/' : null;
    }
    return null;
  }
  function browserLang(langs) {
    for (var i = 0; i < langs.length; i++) {
      var p = String(langs[i]).toLowerCase().slice(0, 2);
      if (ok(p)) return p;
    }
    return 'en'; /* fallback matches the market dock: non-ko/en/ja -> en */
  }
  /* Language explicitly named by the URL itself, or null. Covers
     ?lang=, /en/ and /ja/ path segments, markets-en/-ja.html and
     blog posts ending -en/-ja/-ko.html. */
  function explicitLang(path, query) {
    if (ok(query)) return query;
    var p = norm(path);
    var m = p.match(/\/(en|ja)\/$/) || p.match(/markets-(en|ja)\.html$/);
    if (m) return m[1];
    m = p.match(/-(en|ja|ko)\.html$/);
    if (m) return m[1];
    return null;
  }
  /* Decide the setting + redirect target. Pure, for tests. */
  function decide(o) {
    if (o.bot) return { setting: null, redirect: null };
    var setting;
    var explicit = explicitLang(o.path, o.query);
    if (explicit === 'ko' && o.internal && ok(o.stored) && o.stored !== 'ko' &&
        o.path === '/markets.html') {
      /* Internal KR Markets button: show the Korean market page without
         overwriting the visitor's chosen language. Every other explicit
         URL (including /en/, /ja/ and ?lang=en/ja) wins and updates it. */
      return { setting: o.stored, redirect: null, keepStored: true };
    }
    if (explicit) setting = explicit;                 /* explicit URL wins + updates choice */
    else if (!o.internal) setting = browserLang(o.langs || []); /* external entry: browser language */
    else if (ok(o.stored)) setting = o.stored;        /* internal move: manual choice */
    else setting = browserLang(o.langs || []);        /* first visit */
    var target = counterpart(o.path, setting);
    var redirect = null;
    if (target) {
      var tp = norm(target.split('?')[0]);
      var cp = norm(o.path);
      var tq = (target.split('?')[1] || '');
      var cq = o.query ? 'lang=' + o.query : '';
      if (tp !== cp || (tq && tq !== cq)) redirect = target;
    }
    return { setting: setting, redirect: redirect };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { counterpart: counterpart, decide: decide, browserLang: browserLang, explicitLang: explicitLang };
    return;
  }

  try {
    var bot = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless/i
      .test(navigator.userAgent || '');
    if (bot) return;
    var q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    var langs = (navigator.languages && navigator.languages.length)
      ? navigator.languages : [navigator.language || ''];
    var internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    var d = decide({ path: location.pathname, query: q, stored: stored, langs: langs, bot: false, internal: internal });
    var setting = d.setting;
    try {
      if (!d.keepStored) localStorage.setItem(KEY, setting);
      localStorage.setItem(VISITED, '1');
    } catch (e) {}
    window.__hinaLangSetting = setting;

    if (d.redirect) {
      var n = 0;
      try {
        n = parseInt(sessionStorage.getItem('hina-lang-redirects') || '0', 10) || 0;
        sessionStorage.setItem('hina-lang-redirects', String(n + 1));
      } catch (e) {}
      if (n < 3) {
        var extra = '';
        if (location.search && d.redirect.indexOf('lang=') === -1) extra = location.search;
        location.replace(d.redirect + extra + location.hash);
        return;
      }
    } else {
      try { sessionStorage.removeItem('hina-lang-redirects'); } catch (e) {}
    }

    /* --- common UI links + labels follow the setting --- */
    var BLOG = {
      ko: 'https://tkdhlckzk.blogspot.com',
      en: 'https://hina-invest1.blogspot.com',
      ja: 'https://hina-invest2.blogspot.com'
    };
    var LABELS = [
      { re: /^(🏠\s*)?(홈|Home|ホーム)$/, t: { ko: '🏠 홈', en: '🏠 Home', ja: '🏠 ホーム' } },
      { re: /^(🧮\s*)?(계산기|Calculators|計算機)$/, t: { ko: '🧮 계산기', en: '🧮 Calculators', ja: '🧮 計算機' } },
      { re: /^(🇰🇷\s*)?(시장 Markets|KR Markets|韓国マーケット|KR 시장 Markets)$/,
        t: { ko: '🇰🇷 시장 Markets', en: 'KR Markets', ja: '韓国マーケット' }, kr: true },
      { re: /^(📈\s*)?(아침 시장|Morning Markets|朝のマーケット)$/,
        t: { ko: '📈 아침 시장', en: '📈 Morning Markets', ja: '📈 朝のマーケット' } },
      { re: /^(📈\s*)?(시장 Markets|Markets|マーケット)$/,
        t: { ko: '📈 시장 Markets', en: '📈 Markets', ja: '📈 マーケット' } },
      { re: /^(실시간 차트|Live Chart|リアルタイムチャート)$/,
        t: { ko: '실시간 차트', en: 'Live Chart', ja: 'リアルタイムチャート' } },
      { re: /^(블로그 시장 탭|Blog Markets|ブログ)$/,
        t: { ko: '블로그 시장 탭', en: 'Blog Markets', ja: 'ブログ' } }
    ];
    function isSwitcher(a) {
      if (a.hasAttribute('hreflang') || a.hasAttribute('data-lang')) return true;
      if (a.closest && a.closest('.hina-lang-tabs')) return true;
      var t = (a.textContent || '').trim();
      return /^(KO|EN|JA|한국어|English|日本語)$/.test(t);
    }
    function switcherLang(a) {
      var v = a.getAttribute('data-lang') || a.getAttribute('hreflang') || '';
      v = String(v).toLowerCase().slice(0, 2);
      if (ok(v)) return v;
      var t = (a.textContent || '').trim();
      if (/^(KO|한국어)$/.test(t)) return 'ko';
      if (/^(EN|English)$/.test(t)) return 'en';
      if (/^(JA|日本語)$/.test(t)) return 'ja';
      try {
        var u = new URL(a.href, location.href);
        var lq = u.searchParams.get('lang');
        if (ok(lq)) return lq;
        var m = u.pathname.match(/\/(en|ja)\/$/);
        if (m) return m[1];
      } catch (e) {}
      return null;
    }
    function relabel(a) {
      var walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) {
        var t = node.nodeValue.trim();
        if (!t) continue;
        for (var i = 0; i < LABELS.length; i++) {
          if (LABELS[i].re.test(t)) {
            node.nodeValue = node.nodeValue.replace(t, LABELS[i].t[setting]);
            break;
          }
        }
      }
    }
    function process() {
      var links = document.querySelectorAll('a[href]');
      links.forEach(function (a) {
        if (isSwitcher(a)) {
          a.addEventListener('click', function () {
            var L = switcherLang(a);
            if (L) { try { localStorage.setItem(KEY, L); } catch (e) {} }
          });
          return;
        }
        var href = a.getAttribute('href') || '';
        var u;
        try { u = new URL(href, location.href); } catch (e) { return; }
        var text = (a.textContent || '').trim();
        var isKr = /🇰🇷/.test(text) || /^(KR Markets|韓国マーケット|시장 Markets)$/.test(text);
        if (/blogspot\.com$/.test(u.hostname)) {
          var cur = u.hostname.indexOf('hina-invest1') > -1 ? 'en'
            : u.hostname.indexOf('hina-invest2') > -1 ? 'ja' : 'ko';
          if (cur !== setting) {
            var keep = (u.pathname === '/p/markets.html' && setting !== 'ja')
              ? '/p/markets.html' : '/';
            a.setAttribute('href', BLOG[setting] + keep);
          }
          relabel(a);
          return;
        }
        if (u.origin !== location.origin) return;
        if (a.classList && a.classList.contains('hina-home-btn')) {
          a.setAttribute('href', setting === 'ko' ? '/' : '/' + setting + '/');
        } else if (!isKr) {
          var target = counterpart(u.pathname, setting);
          if (target) a.setAttribute('href', target + (u.hash || ''));
        }
        relabel(a);
      });
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', process);
    } else process();
  } catch (e) { /* never break the page for language keeping */ }
})();
