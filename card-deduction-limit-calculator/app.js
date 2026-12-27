'use strict';
/* 신용카드 소득공제 한도·추가 사용액 계산기 (2026년 귀속)
   근거: 조세특례제한법 제126조의2 (2025.12.23 개정, 2026.1.1 이후 사용분)
   - 최저사용금액 = 총급여 25%, 문턱은 신용 15% → 체크·현금(+문화체육) 30% → 전통시장·대중교통 40% 순 차감
   - 기본한도: 총급여 7,000만 이하 300만(자녀 1명 350만·2명 이상 400만), 초과 250만(275만·300만)
   - 추가한도: 기본한도 초과분 중 전통시장·대중교통(+문화체육, 7,000만 이하) 공제분, 300만(초과 200만) */
(function () {
  var lang = (document.documentElement.lang || 'ko').slice(0, 2);
  var L = {
    ko: { won: '원', none: '이미 한도를 채웠어요', impossible: '이 수단만으로는 채울 수 없어요',
      cur: '현재 카드 소득공제액', base: '기본한도', extra: '추가한도(전통시장·대중교통 등)', max: '최대 가능 공제액',
      room: '한도까지 남은 공제 여력', thresh: '최저사용금액(총급여 25%)', total: '현재 사용액 합계',
      save: '예상 절세액(지방소득세 포함)', saveMax: '한도를 다 채우면 예상 절세액',
      needBase: '기본한도를 채우는 추가 사용액', needMax: '최대 한도까지 채우는 추가 사용액',
      credit: '신용카드 15%', debit: '체크카드·현금영수증 30%', market: '전통시장·대중교통 40%', culture: '문화체육 30%',
      noteThresh: '아직 최저사용금액(총급여 25%)을 넘지 못해 현재 공제는 0원이에요. 문턱을 넘는 금액부터 공제가 시작됩니다.',
      noteFull: '이미 최대 한도까지 공제받고 있어요. 더 써도 카드 소득공제는 늘지 않습니다.',
      noteRoom: '남은 여력은 결제수단 공제율이 높을수록 적은 추가 사용액으로 채울 수 있어요. 단, 공제 때문에 필요 없는 소비를 늘리는 건 손해예요.',
      usage: '한도 사용률' },
    en: { won: ' KRW', none: 'Limit already filled', impossible: 'Cannot fill with this method alone',
      cur: 'Current card income deduction', base: 'Base limit', extra: 'Extra limit (traditional market · transit etc.)', max: 'Maximum possible deduction',
      room: 'Deduction room left to the limit', thresh: 'Minimum-use threshold (25% of gross salary)', total: 'Current total spending',
      save: 'Estimated tax saved (incl. local tax)', saveMax: 'Estimated tax saved if you fill the limit',
      needBase: 'Extra spending to fill the base limit', needMax: 'Extra spending to reach the maximum',
      credit: 'Credit card 15%', debit: 'Debit card · cash receipt 30%', market: 'Traditional market · transit 40%', culture: 'Culture · sports 30%',
      noteThresh: 'Total spending is still at or below the minimum-use threshold (25% of gross salary), so the current deduction is ₩0. It starts on spending above the threshold.',
      noteFull: 'You already receive the maximum deduction. More spending will not raise the card deduction.',
      noteRoom: 'A higher deduction rate fills the remaining room with less extra spending. Do not spend more just for the deduction — that loses money.',
      usage: 'Limit used' },
    ja: { won: 'ウォン', none: 'すでに限度まで使っています', impossible: 'この手段だけでは埋められません',
      cur: '現在のカード所得控除額', base: '基本限度', extra: '追加限度（伝統市場・公共交通など）', max: '最大可能な控除額',
      room: '限度まで残っている控除余力', thresh: '最低使用額（総給与の25%）', total: '現在の使用額合計',
      save: '予想節税額（地方所得税含む）', saveMax: '限度まで埋めた場合の予想節税額',
      needBase: '基本限度を埋める追加使用額', needMax: '最大限度まで埋める追加使用額',
      credit: 'クレジットカード 15%', debit: 'チェックカード・現金領収書 30%', market: '伝統市場・公共交通 40%', culture: '文化スポーツ 30%',
      noteThresh: '最低使用額（総給与の25%）を超えていないため、現在の控除は0ウォンです。最低使用額を超えた分から控除されます。',
      noteFull: 'すでに最大限度まで控除を受けています。これ以上使ってもカード所得控除は増えません。',
      noteRoom: '控除率が高い手段ほど、少ない追加使用額で余力を埋められます。ただし控除のために不要な消費を増やすのは損です。',
      usage: '限度使用率' }
  }[lang] || null;
  if (!L) L = { won: '원' };

  function $(id) { return document.getElementById(id); }
  function num(id) { var v = parseFloat(String($(id).value).replace(/[^0-9.]/g, '')); return isFinite(v) && v > 0 ? v : 0; }
  function fmt(v) { return Math.round(v).toLocaleString(lang === 'en' ? 'en-US' : lang === 'ja' ? 'ja-JP' : 'ko-KR') + L.won; }

  var CARD = { thresholdRate: 0.25, salarySplit: 70000000,
    rateCredit: 0.15, rateDebit: 0.30, rateCulture: 0.30, rateMarket: 0.40,
    baseLow: [3000000, 3500000, 4000000], baseHigh: [2500000, 2750000, 3000000],
    extraLow: 3000000, extraHigh: 2000000 };

  function compute(salary, credit, debit, market, culture, kids) {
    var low = salary <= CARD.salarySplit;
    kids = kids >= 2 ? 2 : (kids >= 1 ? 1 : 0);
    var S = low ? credit : credit + culture;
    var D = debit, C = low ? culture : 0, T = market;
    var total = S + D + C + T;
    var M = salary * CARD.thresholdRate;
    var G = S * CARD.rateCredit + D * CARD.rateDebit + C * CARD.rateCulture + T * CARD.rateMarket;
    var sub = 0;
    if (M <= S) sub = M * CARD.rateCredit;
    else if (M <= S + D + C) sub = S * CARD.rateCredit + (M - S) * CARD.rateDebit;
    else sub = S * CARD.rateCredit + (D + C) * CARD.rateDebit + (M - S - D - C) * CARD.rateMarket;
    var eligible = total > M ? Math.max(0, G - sub) : 0;
    var baseLimit = (low ? CARD.baseLow : CARD.baseHigh)[kids];
    var extraLimit = low ? CARD.extraLow : CARD.extraHigh;
    var base = Math.min(eligible, baseLimit);
    var special = T * CARD.rateMarket + C * CARD.rateCulture;
    var extra = Math.min(eligible > baseLimit ? Math.min(special, eligible - baseLimit) : 0, extraLimit);
    return { low: low, total: total, M: M, eligible: eligible, baseLimit: baseLimit,
      extraLimit: extraLimit, base: base, extra: extra, ded: base + extra };
  }

  /* 추가 사용액 역산: 해당 수단에 x를 더했을 때 공제액이 target에 닿는 최소 x (이분탐색, 단조 증가) */
  function needMore(salary, credit, debit, market, culture, kids, kind, target) {
    function dedWith(x) {
      var c = credit, d = debit, m = market, cu = culture;
      if (kind === 'credit') c += x; else if (kind === 'debit') d += x;
      else if (kind === 'market') m += x; else cu += x;
      return compute(salary, c, d, m, cu, kids).ded;
    }
    if (dedWith(0) >= target - 0.5) return 0;
    var hi = 1000000000;
    if (dedWith(hi) < target - 0.5) return -1;
    var lo = 0;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      if (dedWith(mid) >= target - 0.5) hi = mid; else lo = mid;
    }
    return Math.ceil(hi / 1000) * 1000;
  }

  function row(label, value, strong) {
    return '<div class="stat-row' + (strong ? ' stat-row--strong' : '') + '"><span>' + label + '</span><strong>' + value + '</strong></div>';
  }
  function needText(v) { return v === 0 ? L.none : (v < 0 ? L.impossible : fmt(v)); }

  function render() {
    var salary = num('in-salary'), credit = num('in-credit'), debit = num('in-debit');
    var market = num('in-market'), culture = num('in-culture');
    var kids = parseInt($('in-kids').value, 10) || 0;
    var rate = parseFloat($('in-rate').value) || 0.15;
    var r = compute(salary, credit, debit, market, culture, kids);
    var maxDed = r.baseLimit + r.extraLimit;
    var room = Math.max(0, maxDed - r.ded);
    var kinds = ['credit', 'debit', 'market', 'culture'];
    var html = '';
    html += row(L.cur, fmt(r.ded), true);
    html += row(L.base, fmt(r.baseLimit));
    html += row(L.extra, fmt(r.extraLimit));
    html += row(L.max, fmt(maxDed));
    html += row(L.room, fmt(room), true);
    html += row(L.usage, (maxDed ? (r.ded / maxDed * 100).toFixed(1) : '0.0') + '%');
    html += row(L.thresh, fmt(r.M));
    html += row(L.total, fmt(r.total));
    html += row(L.save, fmt(r.ded * rate * 1.1));
    html += row(L.saveMax, fmt(maxDed * rate * 1.1));
    $('out-main').innerHTML = html;

    var t = '<h3 class="sub-heading">' + L.needBase + '</h3>';
    kinds.forEach(function (k) {
      t += row(L[k], needText(needMore(salary, credit, debit, market, culture, kids, k, r.baseLimit)));
    });
    t += '<h3 class="sub-heading">' + L.needMax + '</h3>';
    kinds.forEach(function (k) {
      t += row(L[k], needText(needMore(salary, credit, debit, market, culture, kids, k, maxDed)));
    });
    $('out-need').innerHTML = t;

    var note = r.total <= r.M ? L.noteThresh : (room <= 0.5 ? L.noteFull : L.noteRoom);
    $('out-note').textContent = note;
    try {
      localStorage.setItem('card-deduction-limit', JSON.stringify(
        { salary: salary, credit: credit, debit: debit, market: market, culture: culture, kids: kids, rate: rate }));
    } catch (e) {}
  }

  function init() {
    try {
      var saved = JSON.parse(localStorage.getItem('card-deduction-limit') || 'null');
      if (saved) {
        $('in-salary').value = saved.salary; $('in-credit').value = saved.credit;
        $('in-debit').value = saved.debit; $('in-market').value = saved.market;
        $('in-culture').value = saved.culture; $('in-kids').value = String(saved.kids);
        $('in-rate').value = String(saved.rate);
      }
    } catch (e) {}
    ['in-salary', 'in-credit', 'in-debit', 'in-market', 'in-culture', 'in-kids', 'in-rate'].forEach(function (id) {
      $(id).addEventListener('input', render);
      $(id).addEventListener('change', render);
    });
    var themeBtn = $('btn-theme');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('web-tools:theme', next); } catch (e) {}
    });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
