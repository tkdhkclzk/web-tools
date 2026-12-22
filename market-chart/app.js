/* Market Chart — interactive TradingView advanced chart (web component) with
   symbol / range switching. Shared by KO / EN / JA pages
   (language comes from <body data-lang="...">). */
(function () {
  'use strict';

  var root = document.documentElement;
  var LANG = (document.body.getAttribute('data-lang') || 'ko').toLowerCase();

  /* range key -> TradingView options (visible time range + candle interval) */
  var RANGES = {
    '1D': { timeFrame: '1D', interval: '5' },
    '1W': { timeFrame: '5D', interval: '15' },
    '1M': { timeFrame: '1M', interval: '1D' },
    '1Y': { timeFrame: '1Y', interval: '1D' },
    '5Y': { timeFrame: '5Y', interval: '1W' },
    'ALL': { timeFrame: 'ALL', interval: '1M' }
  };
  var DEFAULT_SYMBOL = 'kospi';
  var DEFAULT_RANGE = '1Y';
  var SYMBOL_ALIASES = { realtyincome: 'o', realty: 'o', 'realty-income': 'o' };

  var MSG = {
    ko: {
      loading: '차트 불러오는 중…',
      slow: '차트가 평소보다 늦게 표시되고 있어요. 잠시만 더 기다려 주세요…',
      noData: '이 종목의 차트 데이터를 TradingView 위젯에서 불러오지 못했어요. 잠시 후 다시 시도하거나 아래 링크로 TradingView에서 직접 열어 보세요.',
      scriptError: '차트 스크립트를 불러오지 못했어요. 네트워크 연결을 확인하거나 아래 링크로 TradingView에서 직접 열어 보세요.'
    },
    en: {
      loading: 'Loading chart…',
      slow: 'The chart is taking longer than usual. One moment…',
      noData: 'The TradingView widget could not load data for this symbol. Try again in a moment, or open it directly on TradingView below.',
      scriptError: 'Could not load the chart script. Check your connection, or open the chart directly on TradingView below.'
    },
    ja: {
      loading: 'チャートを読み込み中…',
      slow: 'チャートの表示に時間がかかっています。もう少しお待ちください…',
      noData: 'この銘柄のチャートデータをTradingViewウィジェットで読み込めませんでした。少し時間をおいて再試行するか、下のリンクからTradingViewで直接ご覧ください。',
      scriptError: 'チャートスクリプトを読み込めませんでした。接続を確認するか、下のリンクからTradingViewで直接ご覧ください。'
    }
  };
  var T = MSG[LANG] || MSG.ko;

  var state = { symbol: DEFAULT_SYMBOL, range: DEFAULT_RANGE };
  var symbols = {};
  var currentEl = null;
  var renderToken = 0;
  var timers = [];

  function $all(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  function qs(param) {
    try {
      return new URLSearchParams(window.location.search).get(param);
    } catch (e) {
      var m = new RegExp('[?&]' + param + '=([^&#]*)').exec(window.location.search);
      return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
    }
  }

  function buildQuery() {
    var q = '?symbol=' + encodeURIComponent(state.symbol);
    if (state.range !== DEFAULT_RANGE) q += '&range=' + encodeURIComponent(state.range);
    return q;
  }

  function updateLangLinks() {
    var q = buildQuery();
    $all('.lang-switch a').forEach(function (a) {
      var base = a.getAttribute('data-base');
      if (base !== null) a.setAttribute('href', base + q);
    });
  }

  function writeUrl() {
    updateLangLinks();
    try {
      window.history.replaceState(null, '', window.location.pathname + buildQuery() + window.location.hash);
    } catch (e) { /* file:// or sandboxed context — ignore */ }
  }

  function readUrl() {
    var s = (qs('symbol') || '').trim().toLowerCase();
    if (s && !symbols[s] && SYMBOL_ALIASES[s]) s = SYMBOL_ALIASES[s];
    if (s && symbols[s]) state.symbol = s;
    var r = (qs('range') || '').trim().toUpperCase();
    if (r && RANGES[r]) state.range = r;
  }

  function paintControls() {
    $all('.sym-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-symbol') === state.symbol;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $all('.range-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-range') === state.range;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var sym = symbols[state.symbol];
    if (!sym) return;
    var title = document.getElementById('chart-title');
    var code = document.getElementById('chart-code');
    var tvLink = document.getElementById('link-tv');
    var yahooLink = document.getElementById('link-yahoo');
    var statusLink = document.getElementById('status-link');

    if (title) title.textContent = sym.name;
    if (code) code.textContent = sym.tv;

    var tvUrl = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(sym.tv);
    if (tvLink) tvLink.href = tvUrl;
    if (statusLink) statusLink.href = tvUrl;
    if (yahooLink) {
      if (sym.yahoo) {
        yahooLink.href = 'https://finance.yahoo.com/quote/' + encodeURIComponent(sym.yahoo) + '/';
        yahooLink.hidden = false;
      } else {
        yahooLink.hidden = true;
      }
    }
  }

  /* ---------- status overlay ---------- */

  function setStatus(kind, text) {
    var stage = document.getElementById('chart-stage');
    var status = document.getElementById('chart-status');
    var textEl = document.getElementById('status-text');
    if (!stage || !status || !textEl) return;
    stage.classList.toggle('is-ready', kind === 'ready');
    stage.classList.toggle('is-error', kind === 'error');
    if (text !== undefined) textEl.textContent = text;
  }

  function clearTimers() {
    timers.forEach(function (id) { window.clearTimeout(id); });
    timers = [];
  }

  /* ---------- TradingView web component (official Advanced Chart) ---------- */

  function buildAttrs() {
    var theme = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var r = RANGES[state.range] || RANGES[DEFAULT_RANGE];
    var sym = symbols[state.symbol];
    /* Boolean attributes are true when present (Lit-style converter). */
    return {
      symbol: sym ? sym.tv : 'KRX:KOSPI',
      interval: r.interval,
      timeFrame: r.timeFrame,
      timezone: 'Asia/Seoul',
      theme: theme,
      chartType: 'candles',
      allowSymbolChange: '',
      showDateRanges: '',
      showDrawingToolbar: ''
    };
  }

  function attachAttrs(el, attrs) {
    Object.keys(attrs).forEach(function (k) {
      el.setAttribute(k, attrs[k]);
    });
  }

  function wcDefined() {
    return typeof customElements !== 'undefined' && !!customElements.get('tv-advanced-chart');
  }

  function mountWidget() {
    var wrap = document.getElementById('chart-wrap');
    if (!wrap) return;
    var token = ++renderToken;
    clearTimers();
    wrap.innerHTML = '';
    currentEl = null;
    setStatus('loading', T.loading);

    timers.push(window.setTimeout(function () {
      if (token !== renderToken) return;
      var stage = document.getElementById('chart-stage');
      if (stage && !stage.classList.contains('is-ready') && !stage.classList.contains('is-error')) {
        setStatus('loading', T.slow);
      }
    }, 8000));

    var tries = 0;
    (function waitForDef() {
      if (token !== renderToken) return;
      if (wcDefined()) { createEl(token); return; }
      if (window.__mcWcError) { setStatus('error', T.scriptError); return; }
      tries += 1;
      if (tries > 60) { setStatus('error', T.scriptError); return; }
      window.setTimeout(waitForDef, 200);
    })();
  }

  function createEl(token) {
    var wrap = document.getElementById('chart-wrap');
    if (!wrap || token !== renderToken) return;
    var el = document.createElement('tv-advanced-chart');
    el.className = 'tv-chart-el';
    attachAttrs(el, buildAttrs());
    wrap.appendChild(el);
    currentEl = el;

    var tries = 0;
    (function poll() {
      if (token !== renderToken) return;
      var frame = el.shadowRoot ? el.shadowRoot.querySelector('iframe') : el.querySelector('iframe');
      if (frame) {
        var done = function () { if (token === renderToken) setStatus('ready'); };
        frame.addEventListener('load', done);
        timers.push(window.setTimeout(done, 2000));
        return;
      }
      tries += 1;
      if (tries === 10) setStatus('ready');
      if (tries < 80) window.setTimeout(poll, 200);
    })();
  }

  function applyState() {
    if (currentEl && document.documentElement.contains(currentEl)) {
      attachAttrs(currentEl, buildAttrs());
    } else {
      mountWidget();
    }
  }

  /* ---------- state changes ---------- */

  function selectSymbol(key) {
    if (!symbols[key]) return;
    if (key === state.symbol) {
      paintControls();
      return;
    }
    state.symbol = key;
    paintControls();
    writeUrl();
    applyState();
  }

  function selectRange(key) {
    if (!RANGES[key]) return;
    if (key === state.range) {
      paintControls();
      return;
    }
    state.range = key;
    paintControls();
    writeUrl();
    applyState();
  }

  /* ---------- theme (shared key with the Web Tools hub: web-tools:theme) ---------- */

  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function bindTheme() {
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('web-tools:theme', next); } catch (e) {}
        applyState();
      });
    }
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var follow = function () {
        var stored = null;
        try { stored = localStorage.getItem('web-tools:theme'); } catch (e) {}
        if (stored === 'light' || stored === 'dark') return;
        root.setAttribute('data-theme', mq.matches ? 'dark' : 'light');
        applyState();
      };
      if (mq.addEventListener) mq.addEventListener('change', follow);
      else if (mq.addListener) mq.addListener(follow);
    }
  }

  function init() {
    $all('.sym-btn').forEach(function (btn) {
      var key = btn.getAttribute('data-symbol');
      symbols[key] = {
        key: key,
        tv: btn.getAttribute('data-tv') || '',
        name: btn.getAttribute('data-name') || btn.textContent.trim(),
        yahoo: btn.getAttribute('data-yahoo') || ''
      };
      btn.addEventListener('click', function () { selectSymbol(key); });
    });
    $all('.range-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { selectRange(btn.getAttribute('data-range')); });
    });
    $all('.lang-switch a').forEach(function (a) {
      a.setAttribute('data-base', a.getAttribute('href') || './');
    });

    readUrl();
    paintControls();
    updateLangLinks();
    bindTheme();
    mountWidget();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
