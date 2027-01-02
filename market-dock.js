/* Hina Insight — shared floating "시장 Markets / 실시간 차트" dock for web-tools pages.
   Unified with the home page: deep navy + gold premium rounded pills,
   animated bar/trend + candle/live-dot icons, left hide arrow. */
(function () {
  'use strict';
  if (document.querySelector('.mkt-dock') || document.getElementById('mkt-dock-css')) return;
  /* Language follows the visitor's chosen language (hina-market-lang,
     set by hina-lang-keep.js / language tabs) on every page; the current
     page language and browser language are only fallbacks. */
  function okLang(v) { return v === 'ko' || v === 'en' || v === 'ja'; }
  var pageLang = (document.documentElement.getAttribute('lang') || '').toLowerCase().slice(0, 2);
  var storedLang = null;
  try { storedLang = window.localStorage.getItem('hina-market-lang'); } catch (e) {}
  /* An explicit language in the URL (?lang=, /en/, /ja/) beats the stored
     choice, matching hina-lang-keep.js; stored only fills marker-less URLs. */
  var explicitLang = null;
  try {
    var qLang = new URLSearchParams(location.search).get('lang');
    if (okLang(qLang)) explicitLang = qLang;
  } catch (e) {}
  if (!explicitLang) {
    var pm = location.pathname.replace(/index\.html$/, '').match(/\/(en|ja)\/$/);
    if (pm) explicitLang = pm[1];
  }
  var lang = explicitLang || (okLang(storedLang) ? storedLang : (okLang(pageLang) ? pageLang : null));
  if (!lang) {
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    lang = 'en';
    for (var i = 0; i < langs.length; i++) {
      var p = String(langs[i]).toLowerCase().slice(0, 2);
      if (okLang(p)) { lang = p; break; }
    }
  }
  var isEn = lang === 'en';
  var isJa = lang === 'ja';
  var MARKET_URL = isEn ? 'https://tkdhkclzk.github.io/markets-en.html?lang=en'
    : isJa ? 'https://tkdhkclzk.github.io/markets-ja.html?lang=ja'
    : 'https://tkdhkclzk.github.io/markets.html?lang=ko';
  var LIVE_URL = 'https://tkdhkclzk.github.io/market-live.html?lang=' + lang;
  var marketStrong = isEn ? 'Markets' : (isJa ? 'マーケット' : '시장');
  var marketSmall = isEn ? 'MORNING BRIEF' : 'MARKETS';
  var liveStrong = isEn ? 'Live Chart' : (isJa ? 'リアルタイムチャート' : '실시간 차트');
  var liveSmall = isEn ? 'REAL-TIME' : 'LIVE CHART';
  var ariaLabel = isEn ? 'Market briefing and live chart'
    : (isJa ? 'マーケットブリーフィングとリアルタイムチャート' : '시장 브리핑 · 실시간 차트 바로가기');
  var hideLabel = isEn ? 'Hide market buttons' : (isJa ? 'マーケットボタンを隠す' : '시장 버튼 숨기기');
  var showLabel = isEn ? 'Show market buttons' : (isJa ? 'マーケットボタンを開く' : '시장 버튼 열기');

  var css = ''
    + '.mkt-dock{margin:0!important;padding:0!important;box-sizing:border-box!important;position:fixed;right:8px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:9999;width:max-content;max-width:100vw;display:flex;flex-direction:column;gap:6px;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .28s ease;will-change:transform;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans KR","Noto Sans JP","Apple SD Gothic Neo","Malgun Gothic",sans-serif}'
    + '.mkt-dock.mkt-hidden{transform:translateX(calc(100% + 28px));opacity:0;pointer-events:none}'
    + '.mkt-dock-btn{margin:0!important;min-height:0!important;max-height:none!important;box-sizing:border-box!important;position:relative;display:flex;align-items:center;gap:7px;height:43px;padding:6px 14px 6px 8px;overflow:hidden;border:1px solid rgba(232,190,106,.82);border-radius:999px;color:#fff;text-decoration:none;white-space:nowrap;background:radial-gradient(120% 170% at 12% 0%,rgba(255,214,128,.24),transparent 46%),linear-gradient(145deg,#1a2942 0%,#0b1424 52%,#050a14 100%);box-shadow:0 10px 24px rgba(2,8,20,.38),0 0 0 1px rgba(255,255,255,.05),0 0 18px rgba(232,190,106,.18),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -8px 14px rgba(0,0,0,.34);backdrop-filter:blur(12px) saturate(1.35);-webkit-backdrop-filter:blur(12px) saturate(1.35);-webkit-tap-highlight-color:transparent;transition:transform .12s ease,box-shadow .12s ease}'
    + '.mkt-dock-btn::after{content:"";position:absolute;inset:1px 10px auto;height:42%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.17),rgba(255,255,255,0));pointer-events:none}'
    + '.mkt-dock-btn:active{transform:translateY(2px) scale(.985);box-shadow:0 5px 16px rgba(2,8,20,.36),0 0 14px rgba(232,190,106,.16),inset 0 1px 0 rgba(255,255,255,.22)}'
    + '.mkt-dock-btn:hover{text-decoration:none}'
    + '.mkt-dock-icon{margin:0!important;padding:0!important;min-height:0!important;box-sizing:border-box!important;position:relative;z-index:1;flex:0 0 29px;width:29px;height:29px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(240,199,111,.72);border-radius:7px;background:linear-gradient(145deg,rgba(255,214,128,.16),rgba(255,255,255,.025));box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 10px rgba(240,199,111,.12)}'
    + '.mkt-dock-live .mkt-dock-icon{border-color:rgba(74,222,168,.62);background:linear-gradient(145deg,rgba(74,222,168,.15),rgba(255,255,255,.025));box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 10px rgba(74,222,168,.14)}'
    + '.mkt-dock-text{margin:0!important;padding:0!important;min-height:0!important;position:relative;z-index:1;display:flex;flex-direction:column;gap:1px;line-height:1.05;letter-spacing:-.02em}'
    + '.mkt-dock-text strong{margin:0!important;padding:0!important;min-height:0!important;font-size:14.5px;font-weight:850}'
    + '.mkt-dock-text small{margin:0!important;padding:0!important;min-height:0!important;font-size:8px;font-weight:750;letter-spacing:.13em;color:rgba(255,255,255,.62)}'
    + '.mkt-dock-hide{min-width:21px!important;min-height:21px!important;max-width:21px!important;max-height:21px!important;box-sizing:border-box!important;flex:none!important;position:absolute;left:-10px;top:50%;transform:translateY(-50%);margin:0!important;z-index:2;width:21px;height:21px;display:flex;align-items:center;justify-content:center;padding:0;border:1px solid rgba(240,199,111,.8);border-radius:50%;background:linear-gradient(145deg,#1b2a44,#070e1b);color:#f2c96f;box-shadow:0 5px 14px rgba(2,8,20,.34),inset 0 1px 0 rgba(255,255,255,.24);cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '.mkt-dock-show{min-width:18px!important;min-height:46px!important;max-width:18px!important;max-height:46px!important;box-sizing:border-box!important;position:fixed;right:0;margin:0!important;bottom:calc(22px + env(safe-area-inset-bottom,0px));z-index:9999;width:18px;height:46px;display:flex;align-items:center;justify-content:center;padding:0;border:1px solid rgba(240,199,111,.8);border-right:0;border-radius:13px 0 0 13px;background:linear-gradient(145deg,#1b2a44,#070e1b);color:#f2c96f;box-shadow:-5px 8px 20px rgba(2,8,20,.3),inset 0 1px 0 rgba(255,255,255,.2);cursor:pointer;opacity:0;pointer-events:none;transform:translateX(100%);transition:transform .35s cubic-bezier(.22,1,.36,1),opacity .25s ease;-webkit-tap-highlight-color:transparent}'
    + '.mkt-dock-show.mkt-visible{opacity:1;pointer-events:auto;transform:translateX(0)}'
    + '.mkt-dock-hide:focus-visible,.mkt-dock-show:focus-visible,.mkt-dock-btn:focus-visible{outline:2px solid #f2c96f;outline-offset:2px}'
    + '.mkt-anim-icon{overflow:visible}'
    + '.mkt-bar{transform-box:fill-box;transform-origin:center bottom;animation:mktBarDance 1.05s ease-in-out infinite alternate}'
    + '.mkt-bar-2{animation-delay:.18s}.mkt-bar-3{animation-delay:.36s}'
    + '.mkt-trend{stroke-dasharray:7 5;animation:mktTrendFlow .75s linear infinite;filter:drop-shadow(0 0 3px rgba(255,224,150,.95))}'
    + '.mkt-candle{transform-box:fill-box;transform-origin:center;animation:mktCandleDance .92s ease-in-out infinite alternate}'
    + '.mkt-candle-2{animation-delay:.16s}.mkt-candle-3{animation-delay:.32s}'
    + '.mkt-live-dot{transform-box:fill-box;transform-origin:center;animation:mktDotPulse .85s ease-in-out infinite alternate;filter:drop-shadow(0 0 4px rgba(74,222,168,.95))}'
    + '@keyframes mktBarDance{from{transform:scaleY(.48)}to{transform:scaleY(1.14)}}'
    + '@keyframes mktTrendFlow{to{stroke-dashoffset:-12}}'
    + '@keyframes mktCandleDance{from{transform:translateY(1.4px) scaleY(.78)}to{transform:translateY(-1.4px) scaleY(1.14)}}'
    + '@keyframes mktDotPulse{from{transform:scale(.72);opacity:.62}to{transform:scale(1.28);opacity:1}}'
    + 'body.has-mkt-dock{padding-bottom:calc(104px + env(safe-area-inset-bottom))!important}'
    /* Desktop only: move the dock from the bottom-right corner into the
       empty right margin below the header, so first-time PC visitors see
       it without scrolling. Below 1440px the side margin is narrower
       than the dock, so tablets/phones keep the original bottom dock. */
    + '@media (min-width:1440px){.mkt-dock{top:184px;right:16px;bottom:auto}.mkt-dock-show{top:198px;bottom:auto}body.has-mkt-dock{padding-bottom:0!important}}'
    + '@media (prefers-reduced-motion:reduce){.mkt-bar,.mkt-trend,.mkt-candle,.mkt-live-dot{animation:none}.mkt-dock,.mkt-dock-show,.mkt-dock-btn{transition:none}}';

  var style = document.createElement('style');
  style.id = 'mkt-dock-css';
  style.textContent = css;
  document.head.appendChild(style);

  var marketIcon = '<svg class="mkt-anim-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<rect class="mkt-bar mkt-bar-1" x="3.5" y="14" width="3.2" height="6.5" rx="1" fill="#d9a441"/>'
    + '<rect class="mkt-bar mkt-bar-2" x="9.2" y="11" width="3.2" height="9.5" rx="1" fill="#f2c96f"/>'
    + '<rect class="mkt-bar mkt-bar-3" x="14.9" y="8" width="3.2" height="12.5" rx="1" fill="#ffe0a1"/>'
    + '<path class="mkt-trend" d="M2.8 13.2 8.2 9.2l3.6 2.2 6.8-6.2" stroke="#fff3cf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M14.8 4.8h4.1v4.1" stroke="#fff3cf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var liveIcon = '<svg class="mkt-anim-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<g class="mkt-candle mkt-candle-1"><path d="M5 4v16" stroke="#34d399" stroke-width="1.5" stroke-linecap="round"/><rect x="3" y="8" width="4" height="8" rx="1" fill="#34d399"/></g>'
    + '<g class="mkt-candle mkt-candle-2"><path d="M11.5 3v17" stroke="#fb7185" stroke-width="1.5" stroke-linecap="round"/><rect x="9.5" y="6.5" width="4" height="9" rx="1" fill="#f43f5e"/></g>'
    + '<g class="mkt-candle mkt-candle-3"><path d="M18 5v15" stroke="#a7f3d0" stroke-width="1.5" stroke-linecap="round"/><rect x="16" y="9" width="4" height="7" rx="1" fill="#10b981"/></g>'
    + '<circle class="mkt-live-dot" cx="20.6" cy="4" r="2" fill="#4ade80"/></svg>';

  var dock = document.createElement('nav');
  dock.className = 'mkt-dock';
  dock.setAttribute('aria-label', ariaLabel);
  dock.innerHTML = ''
    + '<button class="mkt-dock-hide" type="button" aria-label="' + hideLabel + '" aria-expanded="true">'
    + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>'
    + '<a class="mkt-dock-btn" href="' + MARKET_URL + '"><span class="mkt-dock-icon">' + marketIcon + '</span>'
    + '<span class="mkt-dock-text"><strong>' + marketStrong + '</strong><small>' + marketSmall + '</small></span></a>'
    + '<a class="mkt-dock-btn mkt-dock-live" href="' + LIVE_URL + '"><span class="mkt-dock-icon">' + liveIcon + '</span>'
    + '<span class="mkt-dock-text"><strong>' + liveStrong + '</strong><small>' + liveSmall + '</small></span></a>';
  document.body.appendChild(dock);

  var show = document.createElement('button');
  show.className = 'mkt-dock-show';
  show.type = 'button';
  show.setAttribute('aria-label', showLabel);
  show.setAttribute('aria-expanded', 'false');
  show.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
  document.body.appendChild(show);
  document.body.classList.add('has-mkt-dock');


  /* Keep the dock in THIS page's language, even when the page is restored
     from the back/forward cache (pageshow) after viewing market/live in
     another language, or that choice changes in another tab (storage). */
  function labelsFor(l) {
    if (l === 'en') return { m: 'Markets', ms: 'MORNING BRIEF', l: 'Live Chart', ls: 'REAL-TIME',
      mu: 'https://tkdhkclzk.github.io/markets-en.html?lang=en',
      lu: 'https://tkdhkclzk.github.io/market-live.html?lang=en',
      aria: 'Market briefing and live chart', hide: 'Hide market buttons', show: 'Show market buttons' };
    if (l === 'ja') return { m: 'マーケット', ms: 'MARKETS', l: 'リアルタイムチャート', ls: 'LIVE CHART',
      mu: 'https://tkdhkclzk.github.io/markets-ja.html?lang=ja',
      lu: 'https://tkdhkclzk.github.io/market-live.html?lang=ja',
      aria: 'マーケットブリーフィングとリアルタイムチャート', hide: 'マーケットボタンを隠す', show: 'マーケットボタンを開く' };
    return { m: '시장', ms: 'MARKETS', l: '실시간 차트', ls: 'LIVE CHART',
      mu: 'https://tkdhkclzk.github.io/markets.html?lang=ko',
      lu: 'https://tkdhkclzk.github.io/market-live.html?lang=ko',
      aria: '시장 브리핑 · 실시간 차트 바로가기', hide: '시장 버튼 숨기기', show: '시장 버튼 열기' };
  }
  function applyLang(l) {
    if (!okLang(l)) return;
    var t = labelsFor(l);
    var btns = dock.querySelectorAll('.mkt-dock-btn');
    dock.setAttribute('aria-label', t.aria);
    if (btns[0]) {
      btns[0].setAttribute('href', t.mu);
      var a = btns[0].querySelector('strong'), b = btns[0].querySelector('small');
      if (a) a.textContent = t.m;
      if (b) b.textContent = t.ms;
    }
    if (btns[1]) {
      btns[1].setAttribute('href', t.lu);
      var c = btns[1].querySelector('strong'), d = btns[1].querySelector('small');
      if (c) c.textContent = t.l;
      if (d) d.textContent = t.ls;
    }
    var hideBtn = dock.querySelector('.mkt-dock-hide');
    if (hideBtn) hideBtn.setAttribute('aria-label', t.hide);
    show.setAttribute('aria-label', t.show);
  }
  function syncToPageLang() {
    if (explicitLang) { applyLang(explicitLang); return; }
    var v = null;
    try { v = window.localStorage.getItem('hina-market-lang'); } catch (e) {}
    applyLang(okLang(v) ? v : lang);
  }
  window.addEventListener('pageshow', syncToPageLang);
  window.addEventListener('storage', function (e) {
    if (e.key === 'hina-market-lang') applyLang(e.newValue);
  });

  var hide = dock.querySelector('.mkt-dock-hide');
  function hideDock() {
    dock.classList.add('mkt-hidden');
    show.classList.add('mkt-visible');
    hide.setAttribute('aria-expanded', 'false');
    show.setAttribute('aria-expanded', 'false');
  }
  function showDock() {
    dock.classList.remove('mkt-hidden');
    show.classList.remove('mkt-visible');
    hide.setAttribute('aria-expanded', 'true');
    show.setAttribute('aria-expanded', 'true');
  }
  hide.addEventListener('click', hideDock);
  show.addEventListener('click', showDock);
  var startX = null;
  dock.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
  dock.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (dx > 42) hideDock();
  }, { passive: true });


  /* Top home button: back to the main page from any tool/post page.
     Language follows the chosen language. Inserted as the first element
     in <body> so it sits at the very top-left, above page content. */
  (function addHomeButton() {
    if (document.querySelector('.hina-home-btn')) return;
    /* The English/Japanese main page IS this hub (/web-tools/en/ and
       /web-tools/ja/), so a home button there would link to the page
       already on screen and look dead when clicked. Skip it on the
       language main itself; every other page keeps the button. */
    var here = location.pathname.replace(/index\.html$/, '');
    /* Skip by PATH, not by stored language: on the en/ja hub itself the
       button would only link back to the page already on screen. */
    if (here === '/web-tools/en/' || here === '/web-tools/ja/') return;
    var homeUrl = lang === 'en' ? 'https://tkdhkclzk.github.io/web-tools/en/'
      : lang === 'ja' ? 'https://tkdhkclzk.github.io/web-tools/ja/'
      : 'https://tkdhkclzk.github.io/?lang=ko';
    var homeLabel = isEn ? '\u2190 Hina Insight Home'
      : (isJa ? '\u2190 \u30d2\u30ca\u30a4\u30f3\u30b5\u30a4\u30c8 \u30db\u30fc\u30e0'
      : '\u2190 \ud788\ub098 \uc778\uc0ac\uc774\ud2b8 \ud648');
    var bar = document.createElement('div');
    bar.className = 'hina-home-bar';
    bar.innerHTML = '<a class="hina-home-btn" href="' + homeUrl + '">' + homeLabel + '</a>';
    var css2 = '.hina-home-bar{margin:0!important;padding:10px 16px!important;box-sizing:border-box!important;position:relative;z-index:9998;text-align:left;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans KR","Noto Sans JP","Apple SD Gothic Neo","Malgun Gothic",sans-serif}'
      + '.hina-home-btn{display:inline-flex!important;align-items:center;gap:6px;margin:0!important;padding:8px 14px!important;box-sizing:border-box!important;border:1px solid rgba(232,190,106,.82);border-radius:999px;color:#fff!important;text-decoration:none!important;font-size:14px;font-weight:800;line-height:1.2;white-space:nowrap;background:linear-gradient(145deg,#1a2942 0%,#0b1424 52%,#050a14 100%);box-shadow:0 6px 16px rgba(2,8,20,.28),inset 0 1px 0 rgba(255,255,255,.25);-webkit-tap-highlight-color:transparent}'
      + '.hina-home-btn:active{transform:translateY(1px)}'
      + '.hina-home-btn:focus-visible{outline:2px solid #f2c96f;outline-offset:2px}';
    var st = document.createElement('style');
    st.id = 'hina-home-css';
    st.textContent = css2;
    document.head.appendChild(st);
    if (document.body.firstChild) {
      document.body.insertBefore(bar, document.body.firstChild);
    } else {
      document.body.appendChild(bar);
    }
  })();

})();
