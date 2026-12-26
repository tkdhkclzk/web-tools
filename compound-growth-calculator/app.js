/* Compound Growth Calculator — shared logic (KO / EN / JA)
 * Language is taken from <html lang="...">  (ko | en | ja).
 * Zero dependencies. All input stays in this browser (localStorage) and the URL.
 */
(function () {
  'use strict';

  var LANG = (document.documentElement.lang || 'ko').toLowerCase().slice(0, 2);
  if (LANG !== 'en' && LANG !== 'ja') LANG = 'ko';
  var LOCALE = LANG === 'ko' ? 'ko-KR' : (LANG === 'ja' ? 'ja-JP' : 'en-US');

  /* EN (USD) and JA (JPY) use their own defaults, so keep saved state per language. */
  var STORAGE_KEY = 'compound-growth-calculator:v1' + (LANG === 'ko' ? '' : ':' + LANG);
  var SCENARIO_KEY = 'compound-growth-calculator:scenarios:v1' + (LANG === 'ko' ? '' : ':' + LANG);
  var THEME_KEY = 'web-tools:theme';
  var MAX_YEARS = 40;
  var COMPARE_YEARS = [5, 10, 20, 30];
  var MAX_SCENARIOS = 3;

  var DEFAULTS = LANG === 'ja' ? {
    initial: 10000000,
    monthly: 50000,
    rate: 6,
    years: 20,
    comp: 'monthly',
    reinvest: true,
    taxOn: false,
    taxRate: 20.315,
    inflOn: false,
    infl: 2.5
  } : LANG === 'en' ? {
    initial: 10000,
    monthly: 500,
    rate: 6,
    years: 20,
    comp: 'monthly',
    reinvest: true,
    taxOn: false,
    taxRate: 15,
    inflOn: false,
    infl: 2.5
  } : {
    initial: 10000000,
    monthly: 500000,
    rate: 6,
    years: 20,
    comp: 'monthly',
    reinvest: true,
    taxOn: false,
    taxRate: 15.4,
    inflOn: false,
    infl: 2.5
  };

  var T = {
    ko: {
      year: '{y}년',
      yearAfter: '{y}년 후',
      badgeMonthly: '월 복리',
      badgeAnnual: '연 복리',
      badgeSimple: '단리 · 수익 미재투자',
      badgeTaxOn: '세후 · 세율 {v}%',
      badgeTaxOff: '세전',
      badgeInfl: '물가 {v}% 반영',
      resultTitle: '{y}년 후 예상 자산',
      realLabel: '물가상승률 {v}% 반영 실질 가치 (오늘 화폐 가치)',
      realProfitPrefix: '실질 ',
      principal: '누적 원금',
      profit: '순수익',
      ret: '누적 수익률',
      multiple: '원금 대비 배수',
      compareTotal: '총 자산',
      compareReal: '실질',
      chartAria: '연도별 누적 자산 차트 ({y}년)',
      barAria: '{y}년: 총 자산 {total} (원금 {p} + 수익 {f})',
      axisCaption: '연도',
      shareCopied: '공유 링크를 복사했습니다. 붙여넣으면 같은 조건으로 열립니다.',
      shareFailed: '링크를 복사하지 못했습니다. 주소창의 주소를 복사해 주세요.',
      summaryCopied: '요약을 복사했습니다.',
      summaryFailed: '복사하지 못했습니다.',
      resetDone: '기본값으로 초기화했습니다.',
      savedDone: '시나리오를 저장했습니다. ({n}/3)',
      savedFull: '최대 3개까지 저장할 수 있습니다. 하나를 삭제한 뒤 저장해 주세요.',
      loadedDone: '시나리오를 불러왔습니다.',
      deletedDone: '시나리오를 삭제했습니다.',
      scenarioName: '시나리오 {n}',
      scenarioCount: '{n}/3',
      load: '불러오기',
      del: '삭제',
      summaryHeader: '복리 · 적립식 투자 시뮬레이션',
      summaryCond: '조건',
      summaryFooter: '※ 단순 복리 가정 시뮬레이션이며 실제 수익률·세금·수수료는 변동될 수 있고 투자 권유가 아닙니다.',
      cInitial: '초기',
      cMonthly: '월',
      cRate: '연',
      optMonthly: '월 복리',
      optAnnual: '연 복리',
      optSimple: '단리 (수익 미재투자)',
      optTaxOn: '세후 {v}%',
      optTaxOff: '세전',
      optInflOn: '물가 {v}% 반영',
      sep: ' · '
    },
    en: {
      year: '{y} yr',
      yearAfter: 'After {y} years',
      badgeMonthly: 'Monthly compounding',
      badgeAnnual: 'Annual compounding',
      badgeSimple: 'Simple interest (no reinvestment)',
      badgeTaxOn: 'After tax · {v}%',
      badgeTaxOff: 'Before tax',
      badgeInfl: 'Inflation {v}%',
      resultTitle: 'Projected value after {y} years',
      realLabel: 'Inflation-adjusted value ({v}% inflation, in today’s money)',
      realProfitPrefix: 'Real ',
      principal: 'Total invested',
      profit: 'Net profit',
      ret: 'Total return',
      multiple: 'Multiple of principal',
      compareTotal: 'Total value',
      compareReal: 'Real',
      chartAria: 'Year-by-year cumulative balance chart ({y} years)',
      barAria: 'Year {y}: total {total} (principal {p} + profit {f})',
      axisCaption: 'Year',
      shareCopied: 'Share link copied. Paste it to open these exact numbers.',
      shareFailed: 'Could not copy the link. Please copy the address bar URL.',
      summaryCopied: 'Summary copied.',
      summaryFailed: 'Could not copy.',
      resetDone: 'Reset to the defaults.',
      savedDone: 'Scenario saved. ({n}/3)',
      savedFull: 'You can save up to 3 scenarios. Delete one and try again.',
      loadedDone: 'Scenario loaded.',
      deletedDone: 'Scenario deleted.',
      scenarioName: 'Scenario {n}',
      scenarioCount: '{n}/3',
      load: 'Load',
      del: 'Delete',
      summaryHeader: 'Compound growth · Investment simulation',
      summaryCond: 'Inputs',
      summaryFooter: 'Note: a simple compounding simulation. Actual returns, taxes and fees vary, and this is not investment advice.',
      cInitial: 'Initial',
      cMonthly: 'Monthly',
      cRate: 'Return',
      optMonthly: 'monthly compounding',
      optAnnual: 'annual compounding',
      optSimple: 'simple interest (no reinvestment)',
      optTaxOn: 'after {v}% tax',
      optTaxOff: 'before tax',
      optInflOn: 'inflation {v}% applied',
      sep: ' · '
    },
    ja: {
      year: '{y}年',
      yearAfter: '{y}年後',
      badgeMonthly: '月複利',
      badgeAnnual: '年複利',
      badgeSimple: '単利・収益未再投資',
      badgeTaxOn: '税引後・税率{v}%',
      badgeTaxOff: '税引前',
      badgeInfl: '物価{v}%反映',
      resultTitle: '{y}年後の予想資産',
      realLabel: '物価上昇率{v}%反映の実質価値（現在の貨幣価値）',
      realProfitPrefix: '実質 ',
      principal: '累計元本',
      profit: '純利益',
      ret: '累計利益率',
      multiple: '元本比倍率',
      compareTotal: '総資産',
      compareReal: '実質',
      chartAria: '年別の累計資産グラフ（{y}年）',
      barAria: '{y}年：総資産 {total}（元本 {p} ＋ 利益 {f}）',
      axisCaption: '年',
      shareCopied: '共有リンクをコピーしました。貼り付けると同じ条件で開けます。',
      shareFailed: 'リンクをコピーできませんでした。アドレスバーのURLをコピーしてください。',
      summaryCopied: '概要をコピーしました。',
      summaryFailed: 'コピーできませんでした。',
      resetDone: '初期設定に戻しました。',
      savedDone: 'シナリオを保存しました。（{n}/3）',
      savedFull: '保存できるのは最大3件です。1件削除してから保存してください。',
      loadedDone: 'シナリオを読み込みました。',
      deletedDone: 'シナリオを削除しました。',
      scenarioName: 'シナリオ {n}',
      scenarioCount: '{n}/3',
      load: '読込',
      del: '削除',
      summaryHeader: '複利・積立投資シミュレーション',
      summaryCond: '条件',
      summaryFooter: '※ 単純な複利を仮定したシミュレーションです。実際の利回り・税・手数料は変動し、投資勧誘ではありません。',
      cInitial: '初期',
      cMonthly: '毎月',
      cRate: '年',
      optMonthly: '月複利',
      optAnnual: '年複利',
      optSimple: '単利（収益未再投資）',
      optTaxOn: '税引後 {v}%',
      optTaxOff: '税引前',
      optInflOn: '物価 {v}% 反映',
      sep: ' · '
    }
  }[LANG];

  /* ---------- Formatting ---------- */

  function makeFormatter(opts, fallback) {
    try {
      return new Intl.NumberFormat(LOCALE, opts);
    } catch (e) {
      return fallback || { format: function (x) { return String(x); } };
    }
  }

  var CURRENCY = LANG === 'ja' ? 'JPY' : (LANG === 'en' ? 'USD' : 'KRW');
  var fmtMoney = makeFormatter({ style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 });
  var fmtCompact = makeFormatter({ style: 'currency', currency: CURRENCY, notation: 'compact', maximumFractionDigits: 1 });
  var fmtPct = makeFormatter({ maximumFractionDigits: 1 });

  function money(v) { return fmtMoney.format(Math.round(v)); }
  function compact(v) {
    var n = Math.round(v);
    if (LANG === 'en') return fmtCompact.format(n);
    var abs = Math.abs(n);
    if (LANG === 'ja') {
      if (abs >= 1e12) return (Math.round((n / 1e12) * 10) / 10) + '兆円';
      if (abs >= 1e8) return (Math.round((n / 1e8) * 10) / 10) + '億円';
      if (abs >= 1e4) return Math.round(n / 1e4).toLocaleString(LOCALE) + '万円';
      return n.toLocaleString(LOCALE) + '円';
    }
    if (abs >= 1e12) return '₩' + (Math.round((n / 1e12) * 10) / 10) + '조';
    if (abs >= 1e8) return '₩' + (Math.round((n / 1e8) * 10) / 10) + '억';
    if (abs >= 1e4) return '₩' + Math.round(n / 1e4).toLocaleString(LOCALE) + '만';
    return '₩' + n.toLocaleString(LOCALE);
  }
  function trim(v) { return String(Math.round(v * 1000) / 1000); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function numOr(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $(id) { return document.getElementById(id); }

  function retText(ret) {
    if (ret === null || !isFinite(ret)) return '—';
    return (ret > 0 ? '+' : '') + fmtPct.format(ret) + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  /* ---------- Calculation model ---------- */

  function compute(s, years) {
    var P = s.initial;
    var C = s.monthly;
    var rNet = s.taxOn ? s.rate * (1 - s.taxRate / 100) : s.rate;
    var rr = rNet / 100;
    var n = 12 * years;
    var principal = P + C * n;
    var fv, profit;

    if (!s.reinvest) {
      // Simple interest: each deposit earns simple interest for the time remaining.
      profit = P * rr * years + C * rr * (((n - 1) * n) / 2) / 12;
      fv = principal + profit;
    } else if (s.comp === 'annual') {
      // Annual compounding: interest on the start-of-year balance at year end,
      // then the year's contributions (monthly x 12) are added (conservative).
      var b = P;
      for (var k = 0; k < years; k++) b = b * (1 + rr) + C * 12;
      fv = b;
      profit = fv - principal;
    } else {
      // Monthly compounding: monthly rate = annual / 12, deposits at month end.
      var i = rr / 12;
      if (i === 0) {
        fv = principal;
      } else {
        var g = Math.pow(1 + i, n);
        fv = P * g + C * (g - 1) / i;
      }
      profit = fv - principal;
    }

    var realFv = null, realProfit = null, realRet = null;
    if (s.inflOn) {
      var def = Math.pow(1 + s.infl / 100, years);
      realFv = fv / def;
      realProfit = realFv - principal;
      realRet = principal > 0 ? (realProfit / principal) * 100 : null;
    }

    return {
      years: years,
      principal: principal,
      fv: fv,
      profit: profit,
      ret: principal > 0 ? (profit / principal) * 100 : null,
      realFv: realFv,
      realProfit: realProfit,
      realRet: realRet
    };
  }

  /* ---------- State (inputs, URL, localStorage) ---------- */

  var state = clone(DEFAULTS);
  var scenarios = [];

  function sanitize(o) {
    var src = (o && typeof o === 'object') ? o : {};
    var s = {};
    s.initial = clamp(numOr(src.initial, DEFAULTS.initial), 0, 1e15);
    s.monthly = clamp(numOr(src.monthly, DEFAULTS.monthly), 0, 1e13);
    s.rate = clamp(numOr(src.rate, DEFAULTS.rate), 0, 100);
    s.years = Math.round(clamp(numOr(src.years, DEFAULTS.years), 1, MAX_YEARS));
    s.comp = src.comp === 'annual' ? 'annual' : 'monthly';
    s.reinvest = src.reinvest !== false;
    s.taxOn = src.taxOn === true;
    s.taxRate = clamp(numOr(src.taxRate, DEFAULTS.taxRate), 0, 100);
    s.inflOn = src.inflOn === true;
    s.infl = clamp(numOr(src.infl, DEFAULTS.infl), 0, 30);
    return s;
  }

  function loadState() {
    var saved = null;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (e) { saved = null; }
    return sanitize(saved);
  }

  function applyParams(s) {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    var any = false, v;
    function n(k) {
      if (!q.has(k)) return null;
      var x = parseFloat(q.get(k));
      return isFinite(x) ? x : null;
    }
    if ((v = n('i')) !== null) { s.initial = clamp(v, 0, 1e15); any = true; }
    if ((v = n('m')) !== null) { s.monthly = clamp(v, 0, 1e13); any = true; }
    if ((v = n('r')) !== null) { s.rate = clamp(v, 0, 100); any = true; }
    if ((v = n('y')) !== null) { s.years = Math.round(clamp(v, 1, MAX_YEARS)); any = true; }
    if (q.has('c')) {
      var c = q.get('c');
      if (c === 'a' || c === 'annual') { s.comp = 'annual'; any = true; }
      else if (c === 'm' || c === 'monthly') { s.comp = 'monthly'; any = true; }
    }
    if (q.has('ri')) { s.reinvest = q.get('ri') !== '0'; any = true; }
    if (q.has('t')) {
      var t = n('t');
      if (t !== null) { s.taxOn = true; s.taxRate = clamp(t, 0, 100); any = true; }
    }
    if (q.has('f')) {
      var f = n('f');
      if (f !== null) { s.inflOn = true; s.infl = clamp(f, 0, 30); any = true; }
    }
    return any;
  }

  function buildShareUrl(s) {
    var base;
    if (location.origin && location.origin !== 'null') base = location.origin + location.pathname;
    else base = location.href.split('?')[0].split('#')[0];
    var q = [
      'i=' + Math.round(s.initial),
      'm=' + Math.round(s.monthly),
      'r=' + trim(s.rate),
      'y=' + s.years
    ];
    if (s.comp === 'annual') q.push('c=a');
    if (!s.reinvest) q.push('ri=0');
    if (s.taxOn) q.push('t=' + trim(s.taxRate));
    if (s.inflOn) q.push('f=' + trim(s.infl));
    return base + '?' + q.join('&');
  }

  function saveState(syncUrl) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    if (syncUrl) {
      try { history.replaceState(null, '', buildShareUrl(state)); } catch (e) {}
    }
  }

  function loadScenarios() {
    var out = [];
    try {
      var raw = localStorage.getItem(SCENARIO_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        for (var i = 0; i < arr.length && out.length < MAX_SCENARIOS; i++) {
          var item = arr[i];
          if (!item || typeof item !== 'object') continue;
          out.push({ id: String(item.id || ('s' + Date.now() + i)), state: sanitize(item.state) });
        }
      }
    } catch (e) { out = []; }
    return out;
  }

  function saveScenarios() {
    try { localStorage.setItem(SCENARIO_KEY, JSON.stringify(scenarios)); } catch (e) {}
  }

  /* ---------- Toast & clipboard ---------- */

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 3400);
  }

  function copyText(text, okMsg, failMsg) {
    function fallback() {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
      toast(ok ? okMsg : failMsg);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------- Text builders ---------- */

  function condText(s) {
    var compLabel = !s.reinvest ? T.optSimple : (s.comp === 'annual' ? T.optAnnual : T.optMonthly);
    var parts = [
      T.cInitial + ' ' + money(s.initial),
      T.cMonthly + ' ' + money(s.monthly),
      T.cRate + ' ' + trim(s.rate) + '%',
      compLabel,
      T.year.replace('{y}', s.years)
    ];
    if (s.taxOn) parts.push(T.optTaxOn.replace('{v}', trim(s.taxRate)));
    if (s.inflOn) parts.push(T.optInflOn.replace('{v}', trim(s.infl)));
    return parts.join(T.sep);
  }

  function summaryText() {
    var s = state;
    var lines = [];
    lines.push('[' + T.summaryHeader + ']');
    lines.push(T.summaryCond + ': ' + condText(s));
    COMPARE_YEARS.forEach(function (y) {
      var r = compute(s, y);
      lines.push(T.yearAfter.replace('{y}', y) + ': ' + money(r.fv) + ' (' + T.principal + ' ' + money(r.principal) + ' / ' + T.profit + ' ' + money(r.profit) + ' / ' + retText(r.ret) + ')');
    });
    if (COMPARE_YEARS.indexOf(s.years) === -1) {
      var cur = compute(s, s.years);
      lines.push(T.yearAfter.replace('{y}', s.years) + ': ' + money(cur.fv) + ' (' + T.principal + ' ' + money(cur.principal) + ' / ' + T.profit + ' ' + money(cur.profit) + ' / ' + retText(cur.ret) + ')');
    }
    if (s.inflOn) {
      var c = compute(s, s.years);
      lines.push(T.realLabel.replace('{v}', trim(s.infl)) + ': ' + money(c.realFv));
    }
    lines.push(T.summaryFooter);
    return lines.join('\n');
  }

  /* ---------- Sync inputs ---------- */

  function syncInputs() {
    $('in-initial').value = Math.round(state.initial);
    $('in-monthly').value = Math.round(state.monthly);
    $('in-rate').value = trim(state.rate);
    $('in-years-range').value = state.years;
    var radios = document.querySelectorAll('input[name="comp"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === state.comp);
    $('opt-reinvest').checked = state.reinvest;
    $('opt-tax').checked = state.taxOn;
    $('in-tax').value = trim(state.taxRate);
    $('in-tax').disabled = !state.taxOn;
    $('opt-infl').checked = state.inflOn;
    $('in-infl').value = trim(state.infl);
    $('in-infl').disabled = !state.inflOn;
  }

  /* ---------- Render ---------- */

  function renderCompare() {
    var s = state;
    var html = COMPARE_YEARS.map(function (y) {
      var r = compute(s, y);
      var active = (y === s.years);
      var real = s.inflOn ? '<span class="compare-real">' + T.compareReal + ' ' + money(r.realFv) + '</span>' : '';
      return '<button type="button" class="compare-card' + (active ? ' is-active' : '') + '" data-compare-years="' + y + '" aria-pressed="' + active + '">' +
        '<span class="compare-years">' + T.yearAfter.replace('{y}', y) + '</span>' +
        '<strong class="compare-total">' + money(r.fv) + '</strong>' +
        real +
        '<span class="compare-rows">' +
          '<span class="compare-row"><span class="ck">' + T.principal + '</span><span class="cv">' + money(r.principal) + '</span></span>' +
          '<span class="compare-row"><span class="ck">' + T.profit + '</span><span class="cv profit-txt">' + money(r.profit) + '</span></span>' +
          '<span class="compare-row"><span class="ck">' + T.ret + '</span><span class="cv">' + retText(r.ret) + '</span></span>' +
        '</span>' +
        '</button>';
    }).join('');
    $('compare-grid').innerHTML = html;
  }

  function renderChart() {
    var s = state;
    var bars = $('chart-bars');
    var xrow = $('chart-x');
    var series = [];
    var maxValue = 0;
    for (var y = 1; y <= s.years; y++) {
      var r = compute(s, y);
      series.push(r);
      if (r.fv > maxValue) maxValue = r.fv;
    }
    var max = maxValue > 0 ? maxValue : 1;

    $('y-max').textContent = compact(maxValue);
    $('y-mid').textContent = compact(maxValue / 2);
    bars.setAttribute('aria-label', T.chartAria.replace('{y}', s.years));

    var barsHtml = '';
    var xHtml = '';
    for (var i = 0; i < series.length; i++) {
      var item = series[i];
      var ph = clamp((item.principal / max) * 100, 0, 100);
      var fh = clamp((Math.max(0, item.profit) / max) * 100, 0, 100);
      var label = T.barAria
        .replace('{y}', item.years)
        .replace('{total}', money(item.fv))
        .replace('{p}', money(item.principal))
        .replace('{f}', money(item.profit));
      barsHtml += '<button type="button" class="bar-col' + (item.years === s.years ? ' is-active' : '') + '" data-bar-years="' + item.years + '" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">' +
        '<span class="bar-profit" style="height:' + fh.toFixed(2) + '%"></span>' +
        '<span class="bar-principal" style="height:' + ph.toFixed(2) + '%"></span>' +
        '</button>';
      var showX = (item.years === 1 || item.years % 5 === 0 || item.years === s.years);
      xHtml += '<span class="x-label">' + (showX ? String(item.years) : '') + '</span>';
    }
    bars.innerHTML = barsHtml;
    xrow.innerHTML = xHtml;
  }

  function renderTable() {
    var s = state;
    $('th-real').hidden = !s.inflOn;
    var rows = '';
    for (var y = 1; y <= s.years; y++) {
      var r = compute(s, y);
      rows += '<tr' + (y === s.years ? ' class="is-current"' : '') + '>' +
        '<th scope="row">' + T.year.replace('{y}', y) + '</th>' +
        '<td class="num">' + money(r.principal) + '</td>' +
        '<td class="num profit-txt">' + money(r.profit) + '</td>' +
        '<td class="num"><strong>' + money(r.fv) + '</strong></td>' +
        '<td class="num">' + retText(r.ret) + '</td>' +
        (s.inflOn ? '<td class="num">' + money(r.realFv) + '</td>' : '') +
        '</tr>';
    }
    $('table-body').innerHTML = rows;
  }

  function render() {
    var s = state;
    var main = compute(s, s.years);

    // Badges
    $('badge-comp').textContent = !s.reinvest ? T.badgeSimple : (s.comp === 'annual' ? T.badgeAnnual : T.badgeMonthly);
    $('badge-tax').textContent = s.taxOn ? T.badgeTaxOn.replace('{v}', trim(s.taxRate)) : T.badgeTaxOff;
    $('badge-infl').hidden = !s.inflOn;
    $('badge-infl').textContent = s.inflOn ? T.badgeInfl.replace('{v}', trim(s.infl)) : '';

    // Main result
    $('h-result').textContent = T.resultTitle.replace('{y}', s.years);
    $('res-total').textContent = money(main.fv);
    $('res-real').hidden = !s.inflOn;
    if (s.inflOn) {
      $('res-real-label').textContent = T.realLabel.replace('{v}', trim(s.infl));
      $('res-real-value').textContent = money(main.realFv);
    }
    $('res-principal').textContent = money(main.principal);
    $('res-profit').textContent = money(main.profit);
    $('res-profit-real').textContent = (s.inflOn && main.realProfit !== null) ? T.realProfitPrefix + money(main.realProfit) : '';
    $('res-return').textContent = retText(main.ret);
    $('res-multiple').textContent = main.principal > 0 ? (main.fv / main.principal).toFixed(2) + '×' : '—';

    // Helper readouts
    $('help-initial').textContent = '= ' + money(s.initial);
    $('help-monthly').textContent = '= ' + money(s.monthly);
    $('out-years').textContent = T.year.replace('{y}', s.years);

    // Active states
    var tabs = document.querySelectorAll('.tab[data-years]');
    for (var i = 0; i < tabs.length; i++) {
      var on = parseInt(tabs[i].getAttribute('data-years'), 10) === s.years;
      tabs[i].classList.toggle('is-active', on);
      tabs[i].setAttribute('aria-pressed', String(on));
    }

    var presetMatch = false;
    var presets = document.querySelectorAll('[data-preset-rate]');
    for (var j = 0; j < presets.length; j++) {
      var hit = parseFloat(presets[j].getAttribute('data-preset-rate')) === s.rate;
      if (hit) presetMatch = true;
      presets[j].classList.toggle('is-active', hit);
    }
    var custom = document.querySelector('[data-preset-custom]');
    if (custom) custom.classList.toggle('is-active', !presetMatch);

    var sets = document.querySelectorAll('[data-set]');
    for (var k = 0; k < sets.length; k++) {
      var field = sets[k].getAttribute('data-set');
      var val = parseFloat(sets[k].getAttribute('data-value'));
      sets[k].classList.toggle('is-active', val === (field === 'initial' ? s.initial : s.monthly));
    }

    var range = $('in-years-range');
    if (parseInt(range.value, 10) !== s.years) range.value = s.years;

    renderCompare();
    renderChart();
    renderTable();
  }

  function renderScenarios() {
    var grid = $('scenario-grid');
    var empty = $('scenario-empty');
    var count = $('scenario-count');
    if (count) count.textContent = T.scenarioCount.replace('{n}', scenarios.length);
    if (!scenarios.length) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    grid.innerHTML = scenarios.map(function (sc, idx) {
      var s = sc.state;
      var cur = compute(s, s.years);
      var minis = COMPARE_YEARS.map(function (y) {
        var r = compute(s, y);
        return '<div><dt>' + T.year.replace('{y}', y) + '</dt><dd>' + money(r.fv) + '</dd></div>';
      }).join('');
      return '<article class="scenario-card" data-id="' + escapeHtml(sc.id) + '">' +
        '<div class="scenario-head">' +
          '<h3 class="scenario-name">' + T.scenarioName.replace('{n}', idx + 1) + '</h3>' +
          '<div class="scenario-actions">' +
            '<button type="button" class="btn btn-sm" data-act="load">' + T.load + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-act="delete">' + T.del + '</button>' +
          '</div>' +
        '</div>' +
        '<p class="scenario-cond">' + escapeHtml(condText(s)) + '</p>' +
        '<p class="scenario-total"><span>' + T.yearAfter.replace('{y}', s.years) + '</span> <strong>' + money(cur.fv) + '</strong> <em>' + retText(cur.ret) + '</em></p>' +
        '<dl class="scenario-mini">' + minis + '</dl>' +
        '</article>';
    }).join('');
  }

  /* ---------- Actions ---------- */

  function changed() {
    render();
    saveState(true);
  }

  function setYears(y) {
    state.years = Math.round(clamp(numOr(y, state.years), 1, MAX_YEARS));
    changed();
  }

  function resetAll() {
    state = clone(DEFAULTS);
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    syncInputs();
    render();
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    toast(T.resetDone);
  }

  function saveScenario() {
    if (scenarios.length >= MAX_SCENARIOS) {
      toast(T.savedFull);
      return;
    }
    scenarios.push({
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      state: clone(state)
    });
    saveScenarios();
    renderScenarios();
    toast(T.savedDone.replace('{n}', scenarios.length));
  }

  function bind() {
    $('in-initial').addEventListener('input', function () {
      state.initial = clamp(numOr(this.value, 0), 0, 1e15);
      changed();
    });
    $('in-monthly').addEventListener('input', function () {
      state.monthly = clamp(numOr(this.value, 0), 0, 1e13);
      changed();
    });
    $('in-rate').addEventListener('input', function () {
      state.rate = clamp(numOr(this.value, 0), 0, 100);
      changed();
    });
    $('in-rate').addEventListener('change', function () {
      this.value = trim(state.rate);
    });
    $('in-tax').addEventListener('input', function () {
      state.taxRate = clamp(numOr(this.value, 0), 0, 100);
      changed();
    });
    $('in-infl').addEventListener('input', function () {
      state.infl = clamp(numOr(this.value, 0), 0, 30);
      changed();
    });
    $('in-tax').addEventListener('change', function () { this.value = trim(state.taxRate); });
    $('in-infl').addEventListener('change', function () { this.value = trim(state.infl); });
    $('in-initial').addEventListener('change', function () { this.value = Math.round(state.initial); });
    $('in-monthly').addEventListener('change', function () { this.value = Math.round(state.monthly); });

    // Quick amount chips
    document.addEventListener('click', function (e) {
      var target = e.target.closest ? e.target.closest('[data-set]') : null;
      if (!target) return;
      var field = target.getAttribute('data-set');
      var value = parseFloat(target.getAttribute('data-value'));
      if (field === 'initial') {
        state.initial = value;
        $('in-initial').value = Math.round(value);
      } else if (field === 'monthly') {
        state.monthly = value;
        $('in-monthly').value = Math.round(value);
      }
      changed();
    });

    // Rate presets
    var presets = document.querySelectorAll('[data-preset-rate]');
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener('click', function () {
        state.rate = parseFloat(this.getAttribute('data-preset-rate'));
        $('in-rate').value = trim(state.rate);
        changed();
      });
    }
    var custom = document.querySelector('[data-preset-custom]');
    if (custom) {
      custom.addEventListener('click', function () {
        var input = $('in-rate');
        input.focus();
        if (input.select) input.select();
      });
    }

    // Compounding radios
    var radios = document.querySelectorAll('input[name="comp"]');
    for (var j = 0; j < radios.length; j++) {
      radios[j].addEventListener('change', function () {
        if (this.checked) {
          state.comp = this.value === 'annual' ? 'annual' : 'monthly';
          changed();
        }
      });
    }

    // Years tabs
    var tabs = document.querySelectorAll('.tab[data-years]');
    for (var k = 0; k < tabs.length; k++) {
      tabs[k].addEventListener('click', function () {
        setYears(parseInt(this.getAttribute('data-years'), 10));
      });
    }

    // Years slider
    $('in-years-range').addEventListener('input', function () {
      setYears(parseInt(this.value, 10));
    });

    // Options
    $('opt-reinvest').addEventListener('change', function () {
      state.reinvest = this.checked;
      changed();
    });
    $('opt-tax').addEventListener('change', function () {
      state.taxOn = this.checked;
      $('in-tax').disabled = !this.checked;
      changed();
    });
    $('opt-infl').addEventListener('change', function () {
      state.inflOn = this.checked;
      $('in-infl').disabled = !this.checked;
      changed();
    });

    // Compare cards (event delegation)
    $('compare-grid').addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('[data-compare-years]') : null;
      if (card) setYears(parseInt(card.getAttribute('data-compare-years'), 10));
    });

    // Chart bars (event delegation)
    $('chart-bars').addEventListener('click', function (e) {
      var bar = e.target.closest ? e.target.closest('[data-bar-years]') : null;
      if (bar) setYears(parseInt(bar.getAttribute('data-bar-years'), 10));
    });

    // View toggle (chart / table)
    $('view-chart').addEventListener('click', function () { setView(true); });
    $('view-table').addEventListener('click', function () { setView(false); });

    // Share / copy / reset
    $('btn-share').addEventListener('click', function () {
      var url = buildShareUrl(state);
      try { history.replaceState(null, '', url); } catch (e) {}
      copyText(url, T.shareCopied, T.shareFailed);
    });
    $('btn-copy').addEventListener('click', function () {
      copyText(summaryText(), T.summaryCopied, T.summaryFailed);
    });
    $('btn-reset').addEventListener('click', resetAll);

    // Scenarios
    $('btn-save-scenario').addEventListener('click', saveScenario);
    $('scenario-grid').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!btn) return;
      var card = btn.closest('.scenario-card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var idx = -1;
      for (var n = 0; n < scenarios.length; n++) if (scenarios[n].id === id) { idx = n; break; }
      if (idx < 0) return;
      if (btn.getAttribute('data-act') === 'load') {
        state = clone(scenarios[idx].state);
        syncInputs();
        changed();
        toast(T.loadedDone);
        var res = $('result');
        if (res && res.scrollIntoView) {
          try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { res.scrollIntoView(); }
        }
      } else if (btn.getAttribute('data-act') === 'delete') {
        scenarios.splice(idx, 1);
        saveScenarios();
        renderScenarios();
        toast(T.deletedDone);
      }
    });

    // Theme toggle (shared key with the Web Tools hub)
    var themeBtn = $('btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      });
    }
  }

  function setView(chart) {
    $('chart-wrap').hidden = !chart;
    $('legend').hidden = !chart;
    $('chart-sub').hidden = !chart;
    $('table-wrap').hidden = chart;
    $('view-chart').classList.toggle('is-active', chart);
    $('view-table').classList.toggle('is-active', !chart);
    $('view-chart').setAttribute('aria-pressed', String(chart));
    $('view-table').setAttribute('aria-pressed', String(!chart));
  }

  /* ---------- Init ---------- */

  function init() {
    state = loadState();
    // A shared link (?i=&m=&r=&y=…) restores an exact snapshot: start from the
    // defaults so optional flags that are absent in the URL mean "off".
    var fromUrl = clone(DEFAULTS);
    if (applyParams(fromUrl)) {
      state = fromUrl;
      saveState(false);
    }
    scenarios = loadScenarios();
    syncInputs();
    bind();
    render();
    renderScenarios();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
