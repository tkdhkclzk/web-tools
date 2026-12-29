/* Hina Insight — shared floating "시장 Markets / 실시간 차트" dock for web-tools pages.
   Same look as the pill buttons on tkdhkclzk.github.io (yellow market pill + red live-chart pill with ECG wave). */
(function () {
  'use strict';
  if (document.querySelector('.mkt-dock') || document.getElementById('mkt-dock-css')) return;

  var lang = (document.documentElement.getAttribute('lang') || 'ko').toLowerCase().slice(0, 2);
  var isEn = lang === 'en';
  var isJa = lang === 'ja';

  var MARKET_URL = (isEn || isJa)
    ? 'https://tkdhkclzk.github.io/markets-en.html'
    : 'https://tkdhkclzk.github.io/markets.html';
  var LIVE_URL = 'https://tkdhkclzk.github.io/market-live.html';

  var labelMarket = isEn ? 'Markets' : (isJa ? '市場 Markets' : '시장 Markets');
  var labelLive = isEn ? 'Live Chart' : (isJa ? 'リアルタイムチャート' : '실시간 차트');
  var ariaLabel = isEn ? 'Market briefing and live chart'
    : (isJa ? '市場ブリーフィングとリアルタイムチャート' : '시장 브리핑 · 실시간 차트 바로가기');

  var css = ''
    + '.mkt-dock{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));z-index:40;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans KR","Noto Sans JP","Apple SD Gothic Neo","Malgun Gothic",sans-serif}'
    + '.mkt-dock-btn{pointer-events:auto;display:inline-flex;align-items:center;gap:5px;padding:10px 16px;border-radius:999px;font-size:14px;font-weight:800;line-height:1.2;letter-spacing:-.01em;text-decoration:none;white-space:nowrap;transition:transform .15s ease,filter .15s ease,box-shadow .15s ease}'
    + '.mkt-dock-btn:hover{transform:translateY(-1px);filter:brightness(1.04);text-decoration:none}'
    + '.mkt-dock-btn:active{transform:translateY(0)}'
    + '.mkt-dock-btn:focus-visible{outline:3px solid rgba(37,99,235,.55);outline-offset:2px}'
    + '.mkt-dock-market{background:#ffb800;color:#111;box-shadow:0 6px 22px rgba(255,184,0,.45)}'
    + '.mkt-dock-live{background:#e11d48;color:#fff;box-shadow:0 6px 22px rgba(225,29,72,.38)}'
    + '.mkt-dock-emoji{font-size:15px;line-height:1}'
    + '.mkt-dock .live-ecg{display:inline-block;width:1.25em;height:1em;vertical-align:-0.14em;margin-right:0.1em;overflow:visible}'
    + '.mkt-dock .ecg-track{stroke:currentColor;opacity:.32;stroke-width:1.8;fill:none}'
    + '.mkt-dock .ecg-line{stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;fill:none;stroke-dasharray:26 42;animation:mktEcgSweep 1.35s linear infinite}'
    + '@keyframes mktEcgSweep{from{stroke-dashoffset:68}to{stroke-dashoffset:0}}'
    + '@media(prefers-reduced-motion:reduce){.mkt-dock .ecg-line{animation:none;stroke-dasharray:none}}'
    + 'body.has-mkt-dock{padding-bottom:calc(88px + env(safe-area-inset-bottom))!important}'
    + '@media(max-width:420px){.mkt-dock-btn{padding:9px 14px;font-size:13px}.mkt-dock{gap:7px;right:max(12px,env(safe-area-inset-right))}}';

  var style = document.createElement('style');
  style.id = 'mkt-dock-css';
  style.textContent = css;
  document.head.appendChild(style);

  var dock = document.createElement('nav');
  dock.className = 'mkt-dock';
  dock.setAttribute('aria-label', ariaLabel);
  dock.innerHTML = ''
    + '<a class="mkt-dock-btn mkt-dock-market" href="' + MARKET_URL + '">'
    +   '<span class="mkt-dock-emoji" aria-hidden="true">📈</span><span>' + labelMarket + '</span>'
    + '</a>'
    + '<a class="mkt-dock-btn mkt-dock-live" href="' + LIVE_URL + '">'
    +   '<svg class="live-ecg" viewBox="0 0 24 16" aria-hidden="true" focusable="false"><path class="ecg-track" d="M1 8 H5 L8 2 L12 14 L15.5 5 L18 8 H23"/><path class="ecg-line" d="M1 8 H5 L8 2 L12 14 L15.5 5 L18 8 H23"/></svg>'
    +   '<span>' + labelLive + '</span>'
    + '</a>';
  document.body.appendChild(dock);
  document.body.classList.add('has-mkt-dock');
})();
