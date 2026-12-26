/* ISA · Pension · IRP Tax Savings Calculator — shared logic (KO / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser.
   - KO: 연금저축·IRP 세액공제 (연금저축 600만 / 합산 900만 원, 16.5%·13.2%)
         + 중개형 ISA (연 2,000만·총 1억 한도, 비과세 200만·서민형 400만, 초과분 9.9% 분리과세 vs 일반계좌 15.4%)
         + ISA 만기 연금계좌 전환 추가 세액공제 (전환액의 10%, 최대 300만 원)
   - EN: Traditional 401(k)/IRA (pre-tax) vs Roth IRA/401(k) (after-tax) vs taxable brokerage,
         same after-tax budget gross-up, 2026 limits ($24,500 401(k) + $7,500 IRA)
   - JA: iDeCo (掛金所得控除 + 運用益非課税) + 新NISA (年360万・生涯1,800万、非課税) vs 特定口座 20.315% */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var raw = (htmlEl.lang || 'ko').toLowerCase();
  var MODE = raw.indexOf('ja') === 0 ? 'ja' : (raw.indexOf('en') === 0 ? 'en' : 'ko');
  var CUR = MODE === 'ko' ? 'KRW' : (MODE === 'en' ? 'USD' : 'JPY');
  var STORAGE_KEY = 'isa-pension-tax:v1:' + MODE;

  /* ---------- constants ---------- */

  var K = {
    SALARY_THRESHOLD: 55000000,
    PENSION_CAP: 6000000,
    TOTAL_CAP: 9000000,
    NAT_LOW: 0.15, LOC_LOW: 0.015,
    NAT_HIGH: 0.12, LOC_HIGH: 0.012,
    ISA_ANNUAL_CAP: 20000000,
    ISA_TOTAL_CAP: 100000000,
    EXEMPT_GENERAL: 2000000,
    EXEMPT_SEOMIN: 4000000,
    ISA_NAT: 0.09, ISA_LOC: 0.009,
    GEN_NAT: 0.14, GEN_LOC: 0.014,
    TRANSFER_PCT: 0.10, TRANSFER_CAP: 3000000
  };
  var U = { TOTAL_LIMIT: 32000, K401_LIMIT: 24500, IRA_LIMIT: 7500, STD_DED_SINGLE: 16100 };
  var JP = { NISA_ANNUAL_CAP: 3600000, NISA_TOTAL_CAP: 18000000, TAX: 0.20315, RES: 0.10, SURTAX: 1.021 };

  /* 2026 federal brackets, single filer (IRS Rev. Proc. 2025-32) */
  var BRACKETS_2026 = [
    { upTo: 12400, rate: 10 }, { upTo: 50400, rate: 12 }, { upTo: 105700, rate: 22 },
    { upTo: 201775, rate: 24 }, { upTo: 256225, rate: 32 }, { upTo: 640600, rate: 35 }, { upTo: Infinity, rate: 37 }
  ];

  var DEFAULTS = {
    ko: { salary: 50000000, pension: 6000000, irp: 3000000, isaType: 'general', isaAnnual: 10000000, isaYears: 5, isaReturn: 5, isaTransfer: 30000000 },
    en: { income: 100000, curRate: 'auto', retRate: 22, invest: 10000, ret: 7, years: 20, ltcg: 15, divYield: 1.5 },
    ja: { idecoMonthly: 23000, inRate: 20, nisa: 1200000, ret: 5, years: 20 }
  };

  var state = {};
  function loadDefaults() {
    var d = DEFAULTS[MODE];
    state = {
      salary: d.salary, pension: d.pension, irp: d.irp, isaType: d.isaType, isaAnnual: d.isaAnnual,
      isaYears: d.isaYears, isaReturn: d.isaReturn, isaTransfer: d.isaTransfer,
      income: d.income, curRate: d.curRate, retRate: d.retRate, invest: d.invest, ret: d.ret, years: d.years,
      ltcg: d.ltcg, divYield: d.divYield,
      idecoMonthly: d.idecoMonthly, inRate: d.inRate, nisa: d.nisa
    };
  }
  loadDefaults();

  var T = {
    ko: {
      copied: '결과를 복사했습니다.', linkCopied: '공유 링크를 복사했습니다.', copyFail: '복사에 실패했습니다.',
      resetDone: '기본 예시로 초기화했습니다.', shareTail: '공유 링크',
      sumTitle: 'ISA·연금저축·IRP 절세 계산기'
    },
    en: {
      copied: 'Result copied.', linkCopied: 'Share link copied.', copyFail: 'Copy failed.',
      resetDone: 'Reset to the example values.', shareTail: 'Share link',
      sumTitle: 'Tax-Advantaged Retirement Savings Calculator'
    },
    ja: {
      copied: '結果をコピーしました。', linkCopied: '共有リンクをコピーしました。', copyFail: 'コピーに失敗しました。',
      resetDone: '例の値にリセットしました。', shareTail: '共有リンク',
      sumTitle: '新NISA・iDeCo 節税シミュレーター'
    }
  }[MODE];

  /* ---------- formatting helpers ---------- */

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function group(intStr) {
    return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtNum(v, dec) {
    dec = dec == null ? 0 : dec;
    var neg = v < 0;
    v = Math.abs(v);
    var p = Math.pow(10, dec);
    var r = Math.round(v * p) / p;
    var s = r.toFixed(dec);
    var parts = s.split('.');
    var out = group(parts[0]);
    if (parts[1]) {
      var f = parts[1].replace(/0+$/, '');
      if (f) out += '.' + f;
    }
    return (neg ? '-' : '') + out;
  }

  function trimNum(v) {
    var r = Math.round(v * 1000) / 1000;
    return String(r);
  }

  function fmtRate(v) {
    return fmtNum(v, 2);
  }

  function fmtExact(v) {
    var a = Math.round(v);
    if (CUR === 'KRW') return fmtNum(a, 0) + '원';
    if (CUR === 'JPY') return fmtNum(a, 0) + '円';
    return (a < 0 ? '-$' : '$') + fmtNum(Math.abs(a), 0);
  }

  function fmtCompact(v) {
    var a = Math.round(Math.abs(v));
    var sign = v < 0 ? '-' : '';
    if (CUR === 'USD') {
      if (a >= 1000000) return sign + '$' + fmtNum(a / 1000000, 2) + 'M';
      if (a >= 10000) return sign + '$' + fmtNum(a / 1000, 0) + 'K';
      return sign + '$' + fmtNum(a, 0);
    }
    if (CUR === 'KRW') {
      if (a >= 100000000) {
        var eok = Math.floor(a / 100000000);
        var man = Math.round((a - eok * 100000000) / 10000);
        if (man >= 10000) { eok += 1; man = 0; }
        return sign + eok + '억' + (man ? ' ' + fmtNum(man, 0) + '만 원' : ' 원');
      }
      if (a >= 1000000) return sign + fmtNum(a / 10000, 1) + '만 원';
      if (a >= 10000) return sign + fmtNum(a / 10000, 0) + '만 원';
      return sign + fmtNum(a, 0) + '원';
    }
    if (a >= 100000000) {
      var oku = Math.floor(a / 100000000);
      var man2 = Math.round((a - oku * 100000000) / 10000);
      if (man2 >= 10000) { oku += 1; man2 = 0; }
      return sign + oku + '億' + (man2 ? fmtNum(man2, 0) + '万円' : '円');
    }
    if (a >= 10000000) return sign + fmtNum(a / 10000, 0) + '万円';
    if (a >= 10000) return sign + fmtNum(a / 10000, 1) + '万円';
    return sign + fmtNum(a, 0) + '円';
  }

  function fmtShort(v) {
    var a = Math.round(Math.abs(v));
    var sign = v < 0 ? '-' : '';
    if (CUR === 'USD') {
      if (a >= 1000000) return sign + '$' + fmtNum(a / 1000000, 2) + 'M';
      if (a >= 10000) return sign + '$' + fmtNum(a / 1000, a >= 100000 ? 0 : 1) + 'K';
      return sign + '$' + fmtNum(a, 0);
    }
    if (CUR === 'KRW') {
      if (a >= 100000000) return sign + fmtNum(a / 100000000, a >= 1000000000 ? 0 : 1) + '억';
      if (a >= 10000) return sign + fmtNum(a / 10000, a >= 1000000 ? 1 : 0) + '만';
      return sign + fmtNum(a, 0) + '원';
    }
    if (a >= 100000000) return sign + fmtNum(a / 100000000, a >= 1000000000 ? 0 : 2) + '億円';
    if (a >= 1000000) return sign + fmtNum(a / 10000, a >= 10000000 ? 0 : 1) + '万円';
    return sign + fmtNum(a, 0) + '円';
  }

  function moneyHTML(v) {
    var exact = fmtExact(v);
    if (CUR === 'USD') return '<span class="js-main">' + exact + '</span>';
    var comp = fmtCompact(v);
    if (comp === exact) return '<span class="js-main">' + comp + '</span>';
    return '<span class="js-main">' + comp + '</span><small class="js-sub">' + exact + '</small>';
  }
  function money(v) { return moneyHTML(v); }

  function futureValue(contrib, rate, n) {
    if (n <= 0) return 0;
    if (rate <= 0) return contrib * n;
    return contrib * (Math.pow(1 + rate, n) - 1) / rate;
  }

  /* Taxable account, year by year: the balance grows at the total return,
     dividends (divYield of the opening balance) are taxed at the gains rate
     and the after-tax remainder is reinvested, which steps up the cost basis.
     Contributions go in at year-end. Taxing (balance - contributions) instead
     would tax those already-taxed reinvested dividends a second time. */
  function taxableAccount(contrib, rate, divYield, gainsRate, n) {
    var balance = 0;
    var basis = 0;
    for (var y = 0; y < n; y++) {
      var dividend = balance * divYield;
      var reinvested = dividend * (1 - gainsRate);
      balance = balance * (1 + rate) - dividend * gainsRate + contrib;
      basis += contrib + reinvested;
    }
    var gain = Math.max(0, balance - basis);
    var tax = gain * gainsRate;
    return { fv: balance, basis: basis, gain: gain, tax: tax, after: balance - tax };
  }

  /* ---------- KO: calculation ---------- */

  function computeKR() {
    var salary = Math.max(0, num(state.salary));
    var pension = Math.max(0, num(state.pension));
    var irp = Math.max(0, num(state.irp));
    var low = salary <= K.SALARY_THRESHOLD;
    var natRate = low ? K.NAT_LOW : K.NAT_HIGH;
    var locRate = low ? K.LOC_LOW : K.LOC_HIGH;
    var ratePct = Math.round((natRate + locRate) * 1000) / 10;

    var pensionUsed = Math.min(pension, K.PENSION_CAP);
    var irpUsed = Math.min(irp, Math.max(0, K.TOTAL_CAP - pensionUsed));
    var deductible = pensionUsed + irpUsed;
    var excess = Math.max(0, pension + irp - deductible);
    var creditNat = Math.round(deductible * natRate);
    var creditLoc = Math.round(deductible * locRate);
    var credit = creditNat + creditLoc;

    var isaAnnualRaw = Math.max(0, num(state.isaAnnual));
    var overAnnual = isaAnnualRaw > K.ISA_ANNUAL_CAP;
    var isaAnnual = Math.min(isaAnnualRaw, K.ISA_ANNUAL_CAP);
    var years = clamp(Math.round(num(state.isaYears)), 1, 30);
    var r = Math.max(0, num(state.isaReturn)) / 100;
    var overTotal = isaAnnual * years > K.ISA_TOTAL_CAP;

    var contribs = [];
    var remaining = K.ISA_TOTAL_CAP;
    for (var i = 0; i < years; i++) {
      var cc = Math.min(isaAnnual, remaining);
      contribs.push(cc);
      remaining -= cc;
    }
    var principal = 0;
    var fv = 0;
    for (var y = 0; y < years; y++) {
      principal += contribs[y];
      fv += contribs[y] * Math.pow(1 + r, years - 1 - y);
    }
    var profit = principal > 0 ? fv - principal : 0;
    if (profit < 0) profit = 0;

    var seomin = state.isaType === 'seomin';
    var exempt = seomin ? K.EXEMPT_SEOMIN : K.EXEMPT_GENERAL;
    var genNat = Math.round(profit * K.GEN_NAT);
    var genLoc = Math.round(profit * K.GEN_LOC);
    var genTax = genNat + genLoc;
    var isaBase = Math.max(0, profit - exempt);
    var isaNat = Math.round(isaBase * K.ISA_NAT);
    var isaLoc = Math.round(isaBase * K.ISA_LOC);
    var isaTax = isaNat + isaLoc;
    var isaSave = genTax - isaTax;
    if (isaSave < 0) isaSave = 0;

    var transfer = Math.max(0, num(state.isaTransfer));
    var transferRaw = transfer * K.TRANSFER_PCT;
    var transferBase = Math.min(transferRaw, K.TRANSFER_CAP);
    var transferCapped = transferRaw > K.TRANSFER_CAP;
    var transferCreditNat = Math.round(transferBase * natRate);
    var transferCreditLoc = Math.round(transferBase * locRate);
    var transferCredit = transferCreditNat + transferCreditLoc;

    var total = credit + isaSave + transferCredit;

    return {
      salary: salary, low: low, natRate: natRate, locRate: locRate, ratePct: ratePct,
      pension: pension, irp: irp, pensionUsed: pensionUsed, irpUsed: irpUsed,
      deductible: deductible, excess: excess,
      creditNat: creditNat, creditLoc: creditLoc, credit: credit,
      isaAnnual: isaAnnual, isaAnnualRaw: isaAnnualRaw, overAnnual: overAnnual, overTotal: overTotal,
      years: years, returnPct: num(state.isaReturn), principal: principal, fv: fv, profit: profit,
      isaType: seomin ? 'seomin' : 'general', exempt: exempt,
      genTax: genTax, genNat: genNat, genLoc: genLoc,
      isaBase: isaBase, isaTax: isaTax, isaNat: isaNat, isaLoc: isaLoc, isaSave: isaSave,
      transfer: transfer, transferBase: transferBase, transferCapped: transferCapped,
      transferCredit: transferCredit, transferCreditNat: transferCreditNat, transferCreditLoc: transferCreditLoc,
      gaugePension: clamp(deductible / K.TOTAL_CAP * 100, 0, 100),
      gaugeIsa: exempt > 0 ? clamp(profit / exempt * 100, 0, 100) : 0,
      total: total
    };
  }

  /* ---------- EN: calculation ---------- */

  function bracketFor(income) {
    for (var i = 0; i < BRACKETS_2026.length; i++) {
      if (income <= BRACKETS_2026[i].upTo) return BRACKETS_2026[i].rate;
    }
    return 37;
  }

  function computeEN() {
    var income = Math.max(0, num(state.income));
    /* Bracket thresholds apply to taxable income, so subtract the 2026
       standard deduction (single filer, Rev. Proc. 2025-32) first. */
    var autoRate = bracketFor(Math.max(0, income - U.STD_DED_SINGLE));
    var curRate = state.curRate === 'auto' ? autoRate : num(state.curRate);
    var t0 = clamp(curRate, 0, 60) / 100;
    var retRate = clamp(num(state.retRate), 0, 60) / 100;
    var invest = Math.max(0, num(state.invest));
    var r = Math.max(0, num(state.ret)) / 100;
    var years = clamp(Math.round(num(state.years)), 1, 50);
    var ltcg = clamp(num(state.ltcg), 0, 40) / 100;
    var divYield = Math.max(0, num(state.divYield)) / 100;

    var pre = t0 >= 0.99 ? invest : invest / (1 - t0);
    var preCapped = false;
    if (pre > U.TOTAL_LIMIT) { pre = U.TOTAL_LIMIT; preCapped = true; }
    var roth = invest;
    var rothCapped = false;
    if (roth > U.TOTAL_LIMIT) { roth = U.TOTAL_LIMIT; rothCapped = true; }

    var tradFv = futureValue(pre, r, years);
    var tradTax = tradFv * retRate;
    var tradAfter = tradFv - tradTax;
    var tradTaxDeferredYear = pre * t0;
    var tradTaxDeferred = tradTaxDeferredYear * years;

    var rothFv = futureValue(roth, r, years);
    var rothAfter = rothFv;

    var taxable = taxableAccount(invest, r, divYield, ltcg, years);
    var taxableFv = taxable.fv;
    var taxableBasis = taxable.basis;
    var taxableGain = taxable.gain;
    var taxableTax = taxable.tax;
    var taxableAfter = taxable.after;

    var best = Math.max(tradAfter, rothAfter, taxableAfter);
    var bestName = best === tradAfter ? 'pre' : (best === rothAfter ? 'roth' : 'taxable');
    var advantage = best - Math.min(tradAfter, rothAfter, taxableAfter);
    var vsTaxable = best - taxableAfter;

    return {
      income: income, autoRate: autoRate, curRate: curRate, retRate: retRate * 100,
      invest: invest, returnPct: num(state.ret), years: years, ltcg: num(state.ltcg), divYield: num(state.divYield),
      pre: pre, preCapped: preCapped, roth: roth, rothCapped: rothCapped,
      tradFv: tradFv, tradTax: tradTax, tradAfter: tradAfter, tradTaxDeferredYear: tradTaxDeferredYear,
      tradTaxDeferred: tradTaxDeferred,
      rothFv: rothFv, rothAfter: rothAfter,
      taxableFv: taxableFv, taxableBasis: taxableBasis, taxableGain: taxableGain, taxableTax: taxableTax,
      taxableAfter: taxableAfter,
      best: best, bestName: bestName, advantage: advantage, vsTaxable: vsTaxable
    };
  }

  /* ---------- JA: calculation ---------- */

  function computeJP() {
    var monthly = Math.max(0, num(state.idecoMonthly));
    var annual = monthly * 12;
    var inRate = clamp(num(state.inRate), 0, 55);
    var combined = inRate / 100 * JP.SURTAX + JP.RES;
    var annualSave = annual * combined;
    var r = Math.max(0, num(state.ret)) / 100;
    var years = clamp(Math.round(num(state.years)), 1, 50);

    var idecoPrincipal = annual * years;
    var idecoFv = futureValue(annual, r, years);
    var idecoGain = Math.max(0, idecoFv - idecoPrincipal);
    var idecoGainSave = idecoGain * JP.TAX;
    var idecoSaveTotal = annualSave * years;
    var idecoBenefit = idecoGainSave + idecoSaveTotal;

    var nisaRaw = Math.max(0, num(state.nisa));
    var nisaOverAnnual = nisaRaw > JP.NISA_ANNUAL_CAP;
    var nisaAnnual = Math.min(nisaRaw, JP.NISA_ANNUAL_CAP);
    var nisaContribs = [];
    var remaining = JP.NISA_TOTAL_CAP;
    for (var i = 0; i < years; i++) {
      var cc = Math.min(nisaAnnual, remaining);
      nisaContribs.push(cc);
      remaining -= cc;
    }
    var nisaOverTotal = nisaAnnual * years > JP.NISA_TOTAL_CAP;
    var nisaPrincipal = 0;
    var nisaFv = 0;
    for (var y = 0; y < years; y++) {
      nisaPrincipal += nisaContribs[y];
      nisaFv += nisaContribs[y] * Math.pow(1 + r, years - 1 - y);
    }
    var nisaGain = Math.max(0, nisaFv - nisaPrincipal);
    var nisaSave = nisaGain * JP.TAX;
    var taxableTax = nisaSave;

    return {
      monthly: monthly, annual: annual, inRate: inRate, combinedPct: Math.round(combined * 1000) / 10,
      annualSave: annualSave, years: years, returnPct: num(state.ret),
      idecoPrincipal: idecoPrincipal, idecoFv: idecoFv, idecoGain: idecoGain,
      idecoGainSave: idecoGainSave, idecoSaveTotal: idecoSaveTotal, idecoBenefit: idecoBenefit,
      nisaRaw: nisaRaw, nisaAnnual: nisaAnnual, nisaOverAnnual: nisaOverAnnual,
      nisaOverTotal: nisaOverTotal, nisaPrincipal: nisaPrincipal, nisaFv: nisaFv,
      nisaGain: nisaGain, nisaSave: nisaSave, taxableTax: taxableTax,
      gaugeNisaAnnual: clamp(nisaAnnual / JP.NISA_ANNUAL_CAP * 100, 0, 100),
      gaugeNisaTotal: clamp(nisaPrincipal / JP.NISA_TOTAL_CAP * 100, 0, 100),
      total: idecoBenefit + nisaSave
    };
  }

  function compute() {
    if (MODE === 'ko') return computeKR();
    if (MODE === 'en') return computeEN();
    return computeJP();
  }

  /* ---------- shared card helper ---------- */

  function cmpCard(tag, total, real, rows, isCur, realMuted) {
    var h = '<div class="compare-card is-static' + (isCur ? ' is-current' : '') + '">';
    h += '<span class="compare-years">' + esc(tag) + '</span>';
    h += '<strong class="compare-total">' + money(total) + '</strong>';
    if (real) h += '<span class="compare-real"' + (realMuted ? ' style="color:var(--text-2);font-weight:600;"' : '') + '>' + real + '</span>';
    h += '<div class="compare-rows">';
    rows.forEach(function (row) {
      h += '<div class="compare-row"><span class="ck">' + esc(row[0]) + '</span><span class="cv' + (row[2] ? ' ' + row[2] : '') + '">' + row[1] + '</span></div>';
    });
    h += '</div></div>';
    return h;
  }

  /* ---------- KO: rendering ---------- */

  function renderKR(c) {
    var body = document.getElementById('summary-body');
    var html = '';

    html += '<div class="result-head"><span class="result-title">절세 효과 합계</span><span class="badges">';
    html += '<span class="badge">공제율 ' + esc(fmtNum(c.ratePct, 1)) + '%</span>';
    html += '<span class="badge">세액공제 한도 900만 원</span>';
    html += '<span class="badge">ISA 비과세 ' + (c.isaType === 'seomin' ? '400만' : '200만') + ' 원</span>';
    html += '</span></div>';

    html += '<div class="result-total">' + money(c.total) + '</div>';
    html += '<p class="result-caption">연금저축·IRP 환급(연 1회) <b>' + esc(fmtCompact(c.credit)) + '</b> + ISA 절세(' + c.years + '년 운용 누적) <b>' + esc(fmtCompact(c.isaSave)) +
      '</b> + ISA 만기 전환 추가 환급(전환한 해 1회) <b>' + esc(fmtCompact(c.transferCredit)) + '</b> = <b>' + esc(fmtCompact(c.total)) + '</b>. 기간이 다른 혜택을 더한 값이라 연 단위 금액은 아닙니다.</p>';

    html += '<dl class="stat-grid">';
    html += '<div class="stat"><dt>연금저축·IRP 세액공제 환급</dt><dd class="profit-txt">' + money(c.credit) +
      '<span class="stat-sub">공제대상 ' + esc(fmtShort(c.deductible)) + ' × ' + esc(fmtNum(c.ratePct, 1)) + '% (국세 ' + esc(fmtExact(c.creditNat)) + ' + 지방 ' + esc(fmtExact(c.creditLoc)) + ')</span></dd></div>';
    html += '<div class="stat"><dt>세액공제 대상 납입액</dt><dd>' + money(c.deductible) +
      '<span class="stat-sub">연금저축 ' + esc(fmtShort(c.pensionUsed)) + ' + IRP ' + esc(fmtShort(c.irpUsed)) + ' / 합산 한도 ' + esc(fmtShort(K.TOTAL_CAP)) + '</span></dd></div>';
    html += '<div class="stat"><dt>한도 초과 납입액</dt><dd' + (c.excess > 0 ? ' class="loss-txt"' : '') + '>' + money(c.excess) +
      '<span class="stat-sub">' + (c.excess > 0 ? '세액공제 없음 · 과세이연만' : '한도 내 납입') + '</span></dd></div>';
    html += '<div class="stat"><dt>ISA 절세액 (일반계좌 대비)</dt><dd class="profit-txt">' + money(c.isaSave) +
      '<span class="stat-sub">ISA 세금 ' + esc(fmtExact(c.isaTax)) + ' · 일반계좌 세금 ' + esc(fmtExact(c.genTax)) + '</span></dd></div>';
    html += '<div class="stat"><dt>ISA 운용 순이익</dt><dd>' + money(c.profit) +
      '<span class="stat-sub">납입 ' + esc(fmtShort(c.principal)) + ' → 평가 ' + esc(fmtShort(c.fv)) + ' (' + esc(fmtNum(c.returnPct, 1)) + '% × ' + c.years + '년)</span></dd></div>';
    html += '<div class="stat"><dt>ISA 만기 전환 추가 환급</dt><dd class="profit-txt">' + money(c.transferCredit) +
      '<span class="stat-sub">전환 ' + esc(fmtShort(c.transfer)) + ' × 10% = ' + esc(fmtShort(c.transferBase)) + ' × ' + esc(fmtNum(c.ratePct, 1)) + '%</span></dd></div>';
    html += '</dl>';

    html += '<div class="gauge">';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">연금계좌 세액공제 한도 사용률</span><span class="gauge-val">' +
      esc(fmtNum(c.gaugePension, 0)) + '% · ' + esc(fmtShort(c.deductible)) + ' / 900만 원</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugePension >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugePension.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">ISA 비과세 한도 사용률</span><span class="gauge-val">' +
      esc(fmtNum(c.gaugeIsa, 0)) + '% · 순이익 ' + esc(fmtShort(c.profit)) + ' / 한도 ' + esc(fmtShort(c.exempt)) + '</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugeIsa >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugeIsa.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '</div>';

    if (c.excess > 0) {
      html += '<div class="notice notice-warn">한도 초과 납입액 <b>' + esc(fmtExact(c.excess)) + '</b>은 올해 세액공제 대상이 아닙니다. 연금저축은 <b>600만 원</b>, 연금저축+IRP는 합산 <b>900만 원</b>이 세액공제 한도입니다. 초과분은 세액공제는 없지만 계좌 안에서 과세이연 혜택은 유지됩니다. 금융사에 신청하면 다음 해 납입액으로 이월할 수 있습니다(자동 이월 아님).</div>';
    }
    if (c.overAnnual) {
      html += '<div class="notice notice-warn">ISA 연 납입한도는 <b>2,000만 원</b>입니다. 입력한 연 납입액 중 초과분은 계산에서 빼고 <b>2,000만 원</b> 기준으로 계산했습니다.</div>';
    }
    if (c.overTotal) {
      html += '<div class="notice notice-warn">ISA 총 납입한도는 <b>1억 원</b>입니다. 총 납입액을 1억 원에 맞춰 계산했습니다.</div>';
    }
    if (c.transferCapped) {
      html += '<div class="notice notice-info">전환액의 10%가 <b>300만 원</b>을 넘어, 추가 세액공제 한도인 <b>300만 원</b> 기준으로 계산했습니다.</div>';
    }
    if (c.deductible === 0 && c.profit <= 0 && c.transferCredit === 0) {
      html += '<div class="notice notice-info">값을 입력하면 세액공제 환급액과 ISA 절세액을 바로 계산합니다. 총급여 5,500만 원 이하는 16.5%, 초과는 13.2%가 적용됩니다.</div>';
    }

    if (body) body.innerHTML = html;

    /* compare cards */
    var wrap = document.getElementById('compare-body');
    if (wrap) {
      var ch = '<div class="compare-grid">';
      ch += cmpCard('연금저축·IRP만', c.credit, '공제대상 ' + esc(fmtShort(c.deductible)), [
        ['연금저축 공제대상', esc(fmtShort(c.pensionUsed))],
        ['IRP 공제대상', esc(fmtShort(c.irpUsed))],
        ['공제율', esc(fmtNum(c.ratePct, 1)) + '%'],
        ['세액공제 환급', '<span class="profit-txt">' + esc(fmtShort(c.credit)) + '</span>']
      ], false);
      ch += cmpCard('ISA만', c.isaSave, '순이익 ' + esc(fmtShort(c.profit)), [
        ['납입원금', esc(fmtShort(c.principal))],
        ['ISA 세금 (9.9%)', esc(fmtShort(c.isaTax))],
        ['일반계좌 세금 (15.4%)', esc(fmtShort(c.genTax))],
        ['절세액', '<span class="profit-txt">+' + esc(fmtShort(c.isaSave)) + '</span>']
      ], false);
      ch += cmpCard('ISA 만기 전환만', c.transferCredit, '전환 ' + esc(fmtShort(c.transfer)), [
        ['추가 공제대상 (10%)', esc(fmtShort(c.transferBase))],
        ['전환 한도', '최대 300만 원'],
        ['공제율', esc(fmtNum(c.ratePct, 1)) + '%'],
        ['추가 환급', '<span class="profit-txt">+' + esc(fmtShort(c.transferCredit)) + '</span>']
      ], false);
      ch += cmpCard('현재 입력 합계', c.total, '기간이 다른 혜택 합산', [
        ['연금저축·IRP 환급', esc(fmtShort(c.credit))],
        ['ISA 절세', esc(fmtShort(c.isaSave))],
        ['전환 추가 환급', esc(fmtShort(c.transferCredit))],
        ['합계', '<span class="profit-txt">' + esc(fmtShort(c.total)) + '</span>']
      ], true);
      ch += '</div>';
      ch += '<p class="compare-note">세 가지를 함께 활용하면 <b>' + esc(fmtExact(c.total)) + '</b>을 아낍니다. 다만 연금저축·IRP 환급은 해마다, ISA 절세는 ' + c.years + '년 운용 기간 누적, 만기 전환 추가 환급은 전환한 해 한 번만 받는 금액이라 단순 합계로 보세요. 전환 추가 세액공제는 기본 한도 900만 원과 별도로 최대 300만 원까지 늘어납니다. 일반계좌 세금은 순이익 전액이 15.4% 과세 대상(이자·배당 등)이라는 가정입니다.</p>';
      wrap.innerHTML = ch;
    }

    /* table */
    var tWrap = document.getElementById('tax-table-wrap');
    if (tWrap) {
      var levels = [3000000, 6000000, 9000000, 12000000];
      var curDed = c.deductible;
      var found = false;
      for (var i2 = 0; i2 < levels.length; i2++) if (Math.abs(levels[i2] - curDed) < 1) found = true;
      var rows = levels.slice();
      if (!found) rows.push(curDed);
      rows.sort(function (a, b) { return a - b; });

      var th = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>';
      th += '<th>공제대상 납입액 (연)</th><th>총급여 5,500만 이하<br>16.5%</th><th>총급여 5,500만 초과<br>13.2%</th><th>현재 구간 대비</th></tr></thead><tbody>';
      rows.forEach(function (v) {
        var lowRefund = Math.round(v * K.NAT_LOW) + Math.round(v * K.LOC_LOW);
        var highRefund = Math.round(v * K.NAT_HIGH) + Math.round(v * K.LOC_HIGH);
        var isCur = Math.abs(v - curDed) < 1 && curDed > 0;
        var curRefund = isCur ? (c.low ? lowRefund : highRefund) : 0;
        th += '<tr' + (isCur ? ' class="is-current"' : '') + '><th>' + esc(fmtShort(v)) + (isCur ? '<span class="cell-badge">현재</span>' : '') + '</th>';
        th += '<td title="' + esc(fmtExact(lowRefund)) + '">' + esc(fmtShort(lowRefund)) + '</td>';
        th += '<td title="' + esc(fmtExact(highRefund)) + '">' + esc(fmtShort(highRefund)) + '</td>';
        th += '<td>' + (isCur ? (c.low ? esc(fmtShort(curRefund)) : esc(fmtShort(curRefund))) : '—') + '</td>';
        th += '</tr>';
      });
      th += '</tbody></table></div>';
      th += '<p class="field-help">세액공제는 결정세액 한도 내에서만 적용되므로, 다른 공제를 많이 받았다면 실제 환급액은 위 금액보다 적을 수 있습니다. 1,200만 원은 기본 한도 900만 원에 ISA 만기 전환 추가 한도 300만 원을 더한 금액입니다. 국세(15%·12%)와 지방소득세(1.5%·1.2%)를 각각 원 단위로 반올림해 합산했습니다.</p>';
      tWrap.innerHTML = th;
    }
  }

  /* ---------- EN: rendering ---------- */

  function renderEN(c) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var html = '';
    var badges = '</span></div>';

    html += '<div class="result-head"><span class="result-title">After-tax value at retirement — best option</span><span class="badges">';
    html += '<span class="badge">Bracket ' + esc(fmtNum(c.curRate, 0)) + '%</span>';
    html += '<span class="badge">' + esc(c.years) + ' years</span>';
    html += '<span class="badge">Return ' + esc(fmtNum(c.returnPct, 1)) + '%</span>' + badges;

    var bestLabel = c.bestName === 'pre' ? 'Pre-tax 401(k)/Traditional IRA' : (c.bestName === 'roth' ? 'Roth IRA/401(k)' : 'Taxable brokerage');
    html += '<div class="result-total">' + money(c.best) + '</div>';
    html += '<p class="result-caption">Best: <b>' + esc(bestLabel) + '</b> — after-tax at year ' + c.years + '. Same take-home pay into each account. Advantage over the taxable account: <b>' + esc(fmtExact(c.vsTaxable)) + '</b></p>';

    html += '<dl class="stat-grid">';
    html += '<div class="stat"><dt>Pre-tax 401(k)/Traditional IRA</dt><dd class="profit-txt">' + money(c.tradAfter) +
      '<span class="stat-sub">' + esc(fmtExact(c.pre)) + '/yr balance ' + esc(fmtExact(c.tradFv)) + ' − tax ' + esc(fmtExact(c.tradTax)) + '</span></dd></div>';
    html += '<div class="stat"><dt>Roth IRA/401(k)</dt><dd>' + money(c.rothAfter) +
      '<span class="stat-sub">' + esc(fmtExact(c.roth)) + '/yr · tax-free qualified withdrawals</span></dd></div>';
    html += '<div class="stat"><dt>Taxable brokerage</dt><dd>' + money(c.taxableAfter) +
      '<span class="stat-sub">Balance ' + esc(fmtExact(c.taxableFv)) + ' − cap. gains tax ' + esc(fmtExact(c.taxableTax)) + '</span></dd></div>';
    html += '<div class="stat"><dt>Tax deferred this year</dt><dd>' + money(c.tradTaxDeferredYear) +
      '<span class="stat-sub">' + esc(fmtNum(c.curRate, 0)) + '% × ' + esc(fmtExact(c.pre)) + ' · ' + esc(fmtExact(c.tradTaxDeferred)) + ' over ' + c.years + ' yrs</span></dd></div>';
    html += '<div class="stat"><dt>Pre-tax vs taxable advantage</dt><dd class="profit-txt">' + money(c.tradAfter - c.taxableAfter) +
      '<span class="stat-sub">Pre-tax − taxable after-tax value</span></dd></div>';
    html += '<div class="stat"><dt>Roth vs taxable advantage</dt><dd class="profit-txt">' + money(c.rothAfter - c.taxableAfter) +
      '<span class="stat-sub">Roth − taxable after-tax value</span></dd></div>';
    html += '</dl>';

    html += '<div class="gauge">';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">Pre-tax contribution gross-up</span><span class="gauge-val">' +
      esc(fmtExact(c.invest)) + ' after tax → ' + esc(fmtExact(c.pre)) + ' pre-tax</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill gauge-avg" style="width:' + clamp(c.pre / U.TOTAL_LIMIT * 100, 0, 100).toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '</div>';

    if (c.preCapped) {
      html += '<div class="notice notice-warn">The grossed-up pre-tax contribution exceeds the <b>2026 combined limit</b> of $32,000 ($24,500 401(k) + $7,500 IRA), so it was capped there. Lower the annual amount or raise the current tax rate to stay inside the limit.</div>';
    }
    if (c.rothCapped) {
      html += '<div class="notice notice-warn">Roth contributions were capped at the <b>2026 combined limit</b> of $32,000 ($24,500 401(k) + $7,500 IRA).</div>';
    }
    if (c.invest <= 0) {
      html += '<div class="notice notice-info">Enter an annual amount to compare a Traditional 401(k)/IRA, a Roth IRA and a taxable brokerage account. The default shows $10,000 a year for 20 years at 7%.</div>';
    } else {
      html += '<div class="notice notice-info">Each account receives the <b>same after-tax budget</b> of ' + esc(fmtExact(c.invest)) + ' a year. Pre-tax contributions are grossed up to ' + esc(fmtExact(c.pre)) + ' at your ' + esc(fmtNum(c.curRate, 0)) + '% bracket, taxed at ' + esc(fmtNum(c.retRate, 0)) + '% when withdrawn. Taxable dividends are taxed each year at the ' + esc(fmtNum(c.ltcg, 0)) + '% long-term rate.</div>';
    }

    body.innerHTML = html;

    /* compare cards */
    var wrap = document.getElementById('compare-body');
    if (wrap) {
      var ch = '<div class="compare-grid">';
      ch += cmpCard('Pre-tax 401(k)/Traditional IRA', c.tradAfter, 'Taxed at ' + esc(fmtNum(c.retRate, 0)) + '% in retirement', [
        ['Contribution / yr', esc(fmtExact(c.pre))],
        ['Balance at year ' + c.years, esc(fmtShort(c.tradFv))],
        ['Tax on withdrawal', esc(fmtShort(c.tradTax))],
        ['After-tax value', '<span class="profit-txt">' + esc(fmtShort(c.tradAfter)) + '</span>']
      ], c.bestName === 'pre');
      ch += cmpCard('Roth IRA/401(k)', c.rothAfter, 'Tax-free qualified withdrawals', [
        ['Contribution / yr', esc(fmtExact(c.roth))],
        ['Balance at year ' + c.years, esc(fmtShort(c.rothFv))],
        ['Tax on withdrawal', esc('$0')],
        ['After-tax value', '<span class="profit-txt">' + esc(fmtShort(c.rothAfter)) + '</span>']
      ], c.bestName === 'roth');
      ch += cmpCard('Taxable brokerage', c.taxableAfter, 'Capital gains taxed at ' + esc(fmtNum(c.ltcg, 0)) + '%', [
        ['Contribution / yr', esc(fmtExact(c.invest))],
        ['Balance at year ' + c.years, esc(fmtShort(c.taxableFv))],
        ['Capital gains tax', esc(fmtShort(c.taxableTax))],
        ['After-tax value', esc(fmtShort(c.taxableAfter))]
      ], c.bestName === 'taxable');
      ch += '</div>';
      var preRoth = c.tradAfter - c.rothAfter;
      var preRothTxt;
      if (Math.abs(preRoth) < 0.5) {
        preRothTxt = 'The pre-tax account and Roth come out <b>the same</b> when today\'s bracket equals your retirement rate.';
      } else if (preRoth > 0) {
        preRothTxt = 'The pre-tax account is ahead of Roth by <b>' + esc(fmtExact(preRoth)) + '</b>.';
      } else {
        preRothTxt = 'Roth is ahead of the pre-tax account by <b>' + esc(fmtExact(-preRoth)) + '</b>.';
      }
      ch += '<p class="compare-note">With the same take-home pay, the best account adds <b>' + esc(fmtExact(c.vsTaxable)) + '</b> over the taxable account. ' + preRothTxt + ' Pre-tax wins when your retirement tax rate is lower than today\'s bracket; Roth wins in the opposite case.</p>';
      wrap.innerHTML = ch;
    }

    /* table */
    var tWrap = document.getElementById('tax-table-wrap');
    if (tWrap) {
      var horizons = [10, 20, 30];
      if (horizons.indexOf(c.years) === -1) horizons.push(c.years);
      horizons.sort(function (a, b) { return a - b; });
      var th = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>';
      th += '<th>Years</th><th>Pre-tax after tax</th><th>Roth after tax</th><th>Taxable after tax</th><th>Best advantage vs taxable</th></tr></thead><tbody>';
      horizons.forEach(function (y) {
        var tFv = futureValue(c.pre, c.returnPct / 100, y);
        var tAfter = tFv * (1 - c.retRate / 100);
        var rAfter = futureValue(c.roth, c.returnPct / 100, y);
        var txAfter = taxableAccount(c.invest, c.returnPct / 100, c.divYield / 100, c.ltcg / 100, y).after;
        var bestVal = Math.max(tAfter, rAfter, txAfter);
        var isCur = y === c.years;
        th += '<tr' + (isCur ? ' class="is-current"' : '') + '><th>' + y + ' yrs' + (isCur ? '<span class="cell-badge">Now</span>' : '') + '</th>';
        th += '<td title="' + esc(fmtExact(tAfter)) + '">' + esc(fmtShort(tAfter)) + '</td>';
        th += '<td title="' + esc(fmtExact(rAfter)) + '">' + esc(fmtShort(rAfter)) + '</td>';
        th += '<td title="' + esc(fmtExact(txAfter)) + '">' + esc(fmtShort(txAfter)) + '</td>';
        th += '<td class="profit-txt">+' + esc(fmtShort(bestVal - txAfter)) + '</td>';
        th += '</tr>';
      });
      th += '</tbody></table></div>';
      th += '<p class="field-help">After-tax value at each horizon with the current inputs. Pre-tax withdrawals are taxed at your assumed retirement rate; Roth qualified withdrawals are tax-free; the taxable account pays capital gains tax on its gains and yearly tax on the dividend yield. Confirm limits and brackets for your filing status with the IRS.</p>';
      tWrap.innerHTML = th;
    }
  }

  /* ---------- JA: rendering ---------- */

  function renderJP(c) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var html = '';

    html += '<div class="result-head"><span class="result-title">合計お得額（節税＋運用益非課税）</span><span class="badges">';
    html += '<span class="badge">所得税 ' + esc(fmtNum(c.inRate, 0)) + '% ＋ 住民税 10%</span>';
    html += '<span class="badge">' + esc(c.years) + '年</span>';
    html += '<span class="badge">年率 ' + esc(fmtNum(c.returnPct, 1)) + '%</span>';
    html += '</span></div>';

    html += '<div class="result-total">' + money(c.total) + '</div>';
    html += '<p class="result-caption">iDeCo 節税 <b>' + esc(fmtCompact(c.idecoBenefit)) + '</b>（掛金所得控除 ' + esc(fmtCompact(c.idecoSaveTotal)) +
      ' ＋ 運用益非課税 ' + esc(fmtCompact(c.idecoGainSave)) + '） + 新NISA 節税 <b>' + esc(fmtCompact(c.nisaSave)) +
      '</b> = 合計 <b>' + esc(fmtCompact(c.total)) + '</b></p>';

    html += '<dl class="stat-grid">';
    html += '<div class="stat"><dt>iDeCo 掛金所得控除（累計）</dt><dd class="profit-txt">' + money(c.idecoSaveTotal) +
      '<span class="stat-sub">年 ' + esc(fmtShort(c.annualSave)) + ' × ' + c.years + '年（税率 ' + esc(fmtNum(c.inRate, 0)) + '%×1.021 ＋ 住民税10%）</span></dd></div>';
    html += '<div class="stat"><dt>iDeCo 運用資産（非課税）</dt><dd>' + money(c.idecoFv) +
      '<span class="stat-sub">元本 ' + esc(fmtShort(c.idecoPrincipal)) + ' ＋ 運用益 ' + esc(fmtShort(c.idecoGain)) + '</span></dd></div>';
    html += '<div class="stat"><dt>iDeCo 運用益の非課税メリット</dt><dd class="profit-txt">' + money(c.idecoGainSave) +
      '<span class="stat-sub">運用益 ' + esc(fmtShort(c.idecoGain)) + ' × 20.315%</span></dd></div>';
    html += '<div class="stat"><dt>新NISA 運用資産（非課税）</dt><dd>' + money(c.nisaFv) +
      '<span class="stat-sub">元本 ' + esc(fmtShort(c.nisaPrincipal)) + ' ＋ 運用益 ' + esc(fmtShort(c.nisaGain)) + '</span></dd></div>';
    html += '<div class="stat"><dt>新NISA 節税額（特定口座との比較）</dt><dd class="profit-txt">' + money(c.nisaSave) +
      '<span class="stat-sub">同じ運用を特定口座にした場合の税金 ' + esc(fmtShort(c.taxableTax)) + '（20.315%）</span></dd></div>';
    html += '<div class="stat"><dt>iDeCo 月額掛金</dt><dd>' + money(c.monthly) +
      '<span class="stat-sub">年額 ' + esc(fmtExact(c.annual)) + '</span></dd></div>';
    html += '</dl>';

    html += '<div class="gauge">';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">新NISA 年間投資枠の使用率</span><span class="gauge-val">' +
      esc(fmtNum(c.gaugeNisaAnnual, 0)) + '% · ' + esc(fmtShort(c.nisaAnnual)) + ' / 年360万円</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugeNisaAnnual >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugeNisaAnnual.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">新NISA 非課税保有限度額の使用率</span><span class="gauge-val">' +
      esc(fmtNum(c.gaugeNisaTotal, 0)) + '% · ' + esc(fmtShort(c.nisaPrincipal)) + ' / 生涯1,800万円</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugeNisaTotal >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugeNisaTotal.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '</div>';

    if (c.monthly > 75000) {
      html += '<div class="notice notice-warn">iDeCo の月額掛金が、どの加入者区分の上限（2026年12月改正後で最大 <b>月75,000円</b>）も超えています。入力値のまま計算していますが、実際の上限は区分により月23,000〜75,000円です。</div>';
    }
    if (c.nisaOverAnnual) {
      html += '<div class="notice notice-warn">新NISA の年間投資枠は <b>360万円</b>（つみたて投資枠120万円＋成長投資枠240万円）です。超えた分は計算から除き、<b>360万円</b>で計算しました。</div>';
    }
    if (c.nisaOverTotal) {
      html += '<div class="notice notice-warn">新NISA の非課税保有限度額は <b>1,800万円</b>です。元本合計を1,800万円に合わせて計算しています。</div>';
    }
    if (c.monthly <= 0 && c.nisaRaw <= 0) {
      html += '<div class="notice notice-info">金額を入力すると、iDeCo の掛金所得控除・運用益非課税と、新NISA の非課税メリットを計算します。初期値は例として iDeCo 月23,000円・新NISA 年120万円・20年・年率5% を入れています。</div>';
    } else {
      html += '<div class="notice notice-info">iDeCo は掛金が全額所得控除になり、運用益も非課税で再投資されます（受け取り時は退職所得控除・公的年金等控除の対象）。新NISA は運用益・配当が非課税です。どちらも同じ金額を <b>特定口座（税率20.315%）</b>で運用した場合と比べています。</div>';
    }

    body.innerHTML = html;

    /* compare cards */
    var wrap = document.getElementById('compare-body');
    if (wrap) {
      var ch = '<div class="compare-grid">';
      ch += cmpCard('iDeCo のみ', c.idecoBenefit, '60歳まで引き出し不可', [
        ['掛金所得控除（累計）', esc(fmtShort(c.idecoSaveTotal))],
        ['運用益非課税', esc(fmtShort(c.idecoGainSave))],
        ['運用資産', esc(fmtShort(c.idecoFv))],
        ['お得額', '<span class="profit-txt">' + esc(fmtShort(c.idecoBenefit)) + '</span>']
      ], false);
      ch += cmpCard('新NISA のみ', c.nisaSave, 'いつでも引き出し可', [
        ['元本', esc(fmtShort(c.nisaPrincipal))],
        ['運用益', esc(fmtShort(c.nisaGain))],
        ['特定口座なら税金', esc(fmtShort(c.taxableTax))],
        ['節税額', '<span class="profit-txt">' + esc(fmtShort(c.nisaSave)) + '</span>']
      ], false);
      ch += cmpCard('特定口座のみ', 0, '税金 20.315% を負担', [
        ['運用益', esc(fmtShort(c.nisaGain))],
        ['税金（20.315%）', esc(fmtShort(c.taxableTax))],
        ['節税額', esc('0円')],
        ['お得額', esc('0円')]
      ], false, true);
      ch += cmpCard('iDeCo ＋ 新NISA', c.total, '併用がおすすめ', [
        ['iDeCo お得額', esc(fmtShort(c.idecoBenefit))],
        ['新NISA 節税額', esc(fmtShort(c.nisaSave))],
        ['合計', '<span class="profit-txt">' + esc(fmtShort(c.total)) + '</span>']
      ], true);
      ch += '</div>';
      ch += '<p class="compare-note">iDeCo は所得控除で <b>' + esc(fmtExact(c.idecoSaveTotal)) + '</b>、運用益非課税で <b>' + esc(fmtExact(c.idecoGainSave)) +
        '</b>、新NISA は特定口座との差で <b>' + esc(fmtExact(c.nisaSave)) + '</b> のお得。受け取り時の税金（退職所得控除・公的年金等控除）はこの計算に含めていません。</p>';
      wrap.innerHTML = ch;
    }

    /* table */
    var tWrap = document.getElementById('tax-table-wrap');
    if (tWrap) {
      var horizons = [10, 20, 30];
      if (horizons.indexOf(c.years) === -1) horizons.push(c.years);
      horizons.sort(function (a, b) { return a - b; });
      var th = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>';
      th += '<th>運用年数</th><th>iDeCo お得額</th><th>新NISA 節税額</th><th>合計</th><th>特定口座の税金</th></tr></thead><tbody>';
      horizons.forEach(function (y) {
        var iFv = futureValue(c.annual, c.returnPct / 100, y);
        var iGain = Math.max(0, iFv - c.annual * y);
        var iBenefit = iGain * JP.TAX + c.annualSave * y;
        var nPrincipal = 0;
        var nFv = 0;
        var rem = JP.NISA_TOTAL_CAP;
        for (var k = 0; k < y; k++) {
          var cc = Math.min(c.nisaAnnual, rem);
          rem -= cc;
          nPrincipal += cc;
          nFv += cc * Math.pow(1 + c.returnPct / 100, y - 1 - k);
        }
        var nGain = Math.max(0, nFv - nPrincipal);
        var nSave = nGain * JP.TAX;
        var isCur = y === c.years;
        th += '<tr' + (isCur ? ' class="is-current"' : '') + '><th>' + y + '年' + (isCur ? '<span class="cell-badge">現在</span>' : '') + '</th>';
        th += '<td title="' + esc(fmtExact(iBenefit)) + '">' + esc(fmtShort(iBenefit)) + '</td>';
        th += '<td title="' + esc(fmtExact(nSave)) + '">' + esc(fmtShort(nSave)) + '</td>';
        th += '<td class="profit-txt" title="' + esc(fmtExact(iBenefit + nSave)) + '">' + esc(fmtShort(iBenefit + nSave)) + '</td>';
        th += '<td title="' + esc(fmtExact(nSave)) + '">' + esc(fmtShort(nSave)) + '</td>';
        th += '</tr>';
      });
      th += '</tbody></table></div>';
      th += '<p class="field-help">現在の入力条件（iDeCo 月額掛金、所得税率、新NISA 年額、年率リターン）で運用年数ごとに計算した目安です。iDeCo の受け取り時の税金と、新NISA の成長投資枠1,200万円の内枠は含めていません。税率・枠は制度改正で変わることがあります。</p>';
      tWrap.innerHTML = th;
    }
  }

  /* ---------- render (all) ---------- */

  var calcCache = null;

  function render() {
    var c = compute();
    calcCache = c;

    var badge = document.getElementById('rate-badge');
    if (badge && MODE === 'ko') {
      badge.textContent = '공제율 ' + fmtNum(c.ratePct, 1) + '% (' + (c.low ? '총급여 5,500만 이하' : '총급여 5,500만 초과') + ')';
    }
    var bbadge = document.getElementById('bracket-badge');
    if (bbadge && MODE === 'en') {
      bbadge.textContent = 'Marginal bracket: ' + fmtNum(c.curRate, 0) + '%' + (state.curRate === 'auto' ? ' (from income)' : ' (manual)');
    }

    if (MODE === 'ko') renderKR(c);
    else if (MODE === 'en') renderEN(c);
    else renderJP(c);

    saveState();
    updateUrl();
  }

  /* ---------- form sync ---------- */

  function setInputValue(id, v) {
    var el = document.getElementById(id);
    if (!el) return;
    if (document.activeElement === el && (el.type === 'number' || el.tagName === 'SELECT')) return;
    el.value = v;
  }

  function syncChips(selector, attr, value) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var v = parseFloat(nodes[i].getAttribute(attr));
      if (Math.abs(v - value) < 0.001) nodes[i].classList.add('is-active');
      else nodes[i].classList.remove('is-active');
    }
  }

  function syncForm() {
    if (MODE === 'ko') {
      setInputValue('in-salary', state.salary);
      setInputValue('in-pension', state.pension);
      setInputValue('in-irp', state.irp);
      setInputValue('in-isaannual', state.isaAnnual);
      setInputValue('in-isayears', state.isaYears);
      setInputValue('in-isareturn', state.isaReturn);
      setInputValue('in-isatransfer', state.isaTransfer);
      var radios = document.querySelectorAll('input[name="isatype"]');
      for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === state.isaType);
      syncChips('#salary-chips .chip', 'data-salary', num(state.salary));
      syncChips('#pension-chips .chip', 'data-pension', num(state.pension));
      syncChips('#irp-chips .chip', 'data-irp', num(state.irp));
      syncChips('#isaannual-chips .chip', 'data-isaannual', num(state.isaAnnual));
      syncChips('#isayears-chips .chip', 'data-isayears', num(state.isaYears));
      syncChips('#isareturn-chips .chip', 'data-isareturn', num(state.isaReturn));
      syncChips('#isatransfer-chips .chip', 'data-isatransfer', num(state.isaTransfer));
    } else if (MODE === 'en') {
      setInputValue('in-income', state.income);
      setInputValue('in-currate', state.curRate);
      setInputValue('in-retrate', state.retRate);
      setInputValue('in-invest', state.invest);
      setInputValue('in-return', state.ret);
      setInputValue('in-years', state.years);
      setInputValue('in-ltcg', state.ltcg);
      setInputValue('in-divyield', state.divYield);
      syncChips('#income-chips .chip', 'data-income', num(state.income));
      syncChips('#invest-chips .chip', 'data-invest', num(state.invest));
      syncChips('#return-chips .chip', 'data-return', num(state.ret));
      syncChips('#years-chips .chip', 'data-years', num(state.years));
      syncChips('#divyield-chips .chip', 'data-divyield', num(state.divYield));
    } else {
      setInputValue('in-ideco', state.idecoMonthly);
      setInputValue('in-nisa', state.nisa);
      setInputValue('in-return', state.ret);
      setInputValue('in-years', state.years);
      syncChips('#ideco-chips .chip', 'data-ideco', num(state.idecoMonthly));
      syncChips('#inrate-chips .chip', 'data-inrate', num(state.inRate));
      syncChips('#nisa-chips .chip', 'data-nisa', num(state.nisa));
      syncChips('#return-chips .chip', 'data-return', num(state.ret));
      syncChips('#years-chips .chip', 'data-years', num(state.years));
    }
  }

  /* ---------- storage & URL ---------- */

  var urlTimer = null;

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function loadStorage() {
    try {
      var rawStore = localStorage.getItem(STORAGE_KEY);
      if (!rawStore) return false;
      var o = JSON.parse(rawStore);
      if (!o || typeof o !== 'object') return false;
      if (MODE === 'ko') {
        if (o.salary != null) state.salary = Math.max(0, num(o.salary));
        if (o.pension != null) state.pension = Math.max(0, num(o.pension));
        if (o.irp != null) state.irp = Math.max(0, num(o.irp));
        if (o.isaType === 'general' || o.isaType === 'seomin') state.isaType = o.isaType;
        if (o.isaAnnual != null) state.isaAnnual = Math.max(0, num(o.isaAnnual));
        if (o.isaYears != null) state.isaYears = clamp(Math.round(num(o.isaYears)), 1, 30);
        if (o.isaReturn != null) state.isaReturn = clamp(num(o.isaReturn), 0, 50);
        if (o.isaTransfer != null) state.isaTransfer = Math.max(0, num(o.isaTransfer));
      } else if (MODE === 'en') {
        if (o.income != null) state.income = Math.max(0, num(o.income));
        if (o.curRate === 'auto' || o.curRate != null) state.curRate = (o.curRate === 'auto' ? 'auto' : String(clamp(num(o.curRate), 0, 60)));
        if (o.retRate != null) state.retRate = clamp(num(o.retRate), 0, 60);
        if (o.invest != null) state.invest = Math.max(0, num(o.invest));
        if (o.ret != null) state.ret = clamp(num(o.ret), 0, 30);
        if (o.years != null) state.years = clamp(Math.round(num(o.years)), 1, 50);
        if (o.ltcg != null) state.ltcg = clamp(num(o.ltcg), 0, 40);
        if (o.divYield != null) state.divYield = clamp(num(o.divYield), 0, 10);
      } else {
        if (o.idecoMonthly != null) state.idecoMonthly = Math.max(0, num(o.idecoMonthly));
        if (o.inRate != null) state.inRate = clamp(num(o.inRate), 0, 55);
        if (o.nisa != null) state.nisa = Math.max(0, num(o.nisa));
        if (o.ret != null) state.ret = clamp(num(o.ret), 0, 30);
        if (o.years != null) state.years = clamp(Math.round(num(o.years)), 1, 50);
      }
      return true;
    } catch (e) { return false; }
  }

  function stateToParams() {
    var p = [];
    if (MODE === 'ko') {
      p.push('s=' + Math.round(num(state.salary)));
      p.push('p=' + Math.round(num(state.pension)));
      p.push('i=' + Math.round(num(state.irp)));
      p.push('it=' + state.isaType);
      p.push('a=' + Math.round(num(state.isaAnnual)));
      p.push('y=' + Math.round(num(state.isaYears)));
      p.push('r=' + trimNum(num(state.isaReturn)));
      p.push('t=' + Math.round(num(state.isaTransfer)));
    } else if (MODE === 'en') {
      p.push('inc=' + Math.round(num(state.income)));
      p.push('cr=' + (state.curRate === 'auto' ? 'auto' : trimNum(num(state.curRate))));
      p.push('rr=' + trimNum(num(state.retRate)));
      p.push('inv=' + Math.round(num(state.invest)));
      p.push('r=' + trimNum(num(state.ret)));
      p.push('y=' + Math.round(num(state.years)));
      p.push('lt=' + trimNum(num(state.ltcg)));
      p.push('dy=' + trimNum(num(state.divYield)));
    } else {
      p.push('id=' + Math.round(num(state.idecoMonthly)));
      p.push('ir=' + trimNum(num(state.inRate)));
      p.push('n=' + Math.round(num(state.nisa)));
      p.push('r=' + trimNum(num(state.ret)));
      p.push('y=' + Math.round(num(state.years)));
    }
    return p.join('&');
  }

  function shareUrl() {
    return location.origin + location.pathname + '?' + stateToParams();
  }

  function readParams() {
    if (!location.search) return false;
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    var touched = false;
    if (MODE === 'ko') {
      if (q.has('s')) { state.salary = Math.max(0, num(q.get('s'))); touched = true; }
      if (q.has('p')) { state.pension = Math.max(0, num(q.get('p'))); touched = true; }
      if (q.has('i')) { state.irp = Math.max(0, num(q.get('i'))); touched = true; }
      if (q.has('it')) { var it = q.get('it'); if (it === 'general' || it === 'seomin') { state.isaType = it; touched = true; } }
      if (q.has('a')) { state.isaAnnual = Math.max(0, num(q.get('a'))); touched = true; }
      if (q.has('y')) { state.isaYears = clamp(Math.round(num(q.get('y'))), 1, 30); touched = true; }
      if (q.has('r')) { state.isaReturn = clamp(num(q.get('r')), 0, 50); touched = true; }
      if (q.has('t')) { state.isaTransfer = Math.max(0, num(q.get('t'))); touched = true; }
    } else if (MODE === 'en') {
      if (q.has('inc')) { state.income = Math.max(0, num(q.get('inc'))); touched = true; }
      if (q.has('cr')) { var cr = q.get('cr'); state.curRate = (cr === 'auto' ? 'auto' : String(clamp(num(cr), 0, 60))); touched = true; }
      if (q.has('rr')) { state.retRate = clamp(num(q.get('rr')), 0, 60); touched = true; }
      if (q.has('inv')) { state.invest = Math.max(0, num(q.get('inv'))); touched = true; }
      if (q.has('r')) { state.ret = clamp(num(q.get('r')), 0, 30); touched = true; }
      if (q.has('y')) { state.years = clamp(Math.round(num(q.get('y'))), 1, 50); touched = true; }
      if (q.has('lt')) { state.ltcg = clamp(num(q.get('lt')), 0, 40); touched = true; }
      if (q.has('dy')) { state.divYield = clamp(num(q.get('dy')), 0, 10); touched = true; }
    } else {
      if (q.has('id')) { state.idecoMonthly = Math.max(0, num(q.get('id'))); touched = true; }
      if (q.has('ir')) { state.inRate = clamp(num(q.get('ir')), 0, 55); touched = true; }
      if (q.has('n')) { state.nisa = Math.max(0, num(q.get('n'))); touched = true; }
      if (q.has('r')) { state.ret = clamp(num(q.get('r')), 0, 30); touched = true; }
      if (q.has('y')) { state.years = clamp(Math.round(num(q.get('y'))), 1, 50); touched = true; }
    }
    return touched;
  }

  function updateUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(function () {
      try {
        if (window.history && history.replaceState) {
          history.replaceState(null, '', location.pathname + '?' + stateToParams());
        }
      } catch (e) {}
    }, 250);
  }

  /* ---------- copy / toast / reset ---------- */

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2400);
  }

  function copyText(text, okMsg) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        toast(ok ? okMsg : T.copyFail);
      } catch (e) { toast(T.copyFail); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  function buildSummaryText() {
    var c = calcCache || compute();
    var lines = [T.sumTitle];
    if (MODE === 'ko') {
      lines.push('총급여: ' + fmtExact(c.salary) + ' · 공제율 ' + fmtNum(c.ratePct, 1) + '%');
      lines.push('연금저축 ' + fmtExact(c.pensionUsed) + ' + IRP ' + fmtExact(c.irpUsed) + ' → 세액공제 대상 ' + fmtExact(c.deductible) + ' (한도초과 ' + fmtExact(c.excess) + ')');
      lines.push('연금저축·IRP 세액공제 환급: ' + fmtExact(c.credit));
      lines.push('ISA 운용: 납입 ' + fmtExact(c.principal) + ' → 평가 ' + fmtExact(c.fv) + ' (순이익 ' + fmtExact(c.profit) + ')');
      lines.push('ISA 세금: ' + fmtExact(c.isaTax) + ' · 일반계좌 세금: ' + fmtExact(c.genTax) + ' → ISA 절세 ' + fmtExact(c.isaSave));
      lines.push('ISA 만기 전환 ' + fmtExact(c.transfer) + ' → 추가 환급 ' + fmtExact(c.transferCredit));
      lines.push('절세 효과 합계(연금 환급 연 1회 + ISA ' + c.years + '년 누적 + 전환 1회): ' + fmtExact(c.total));
    } else if (MODE === 'en') {
      lines.push('Bracket: ' + fmtNum(c.curRate, 0) + '% · ' + c.years + ' years · return ' + fmtNum(c.returnPct, 1) + '%');
      lines.push('Annual after-tax budget: ' + fmtExact(c.invest) + ' → pre-tax ' + fmtExact(c.pre));
      lines.push('Traditional (pre-tax) after tax: ' + fmtExact(c.tradAfter));
      lines.push('Roth after tax: ' + fmtExact(c.rothAfter));
      lines.push('Taxable after tax: ' + fmtExact(c.taxableAfter));
      lines.push('Best: ' + fmtExact(c.best) + ' · advantage vs taxable: ' + fmtExact(c.vsTaxable));
    } else {
      lines.push('iDeCo 月額 ' + fmtExact(c.monthly) + '（年 ' + fmtExact(c.annual) + '） · 所得税 ' + fmtNum(c.inRate, 0) + '% ＋ 住民税10%');
      lines.push('iDeCo 掛金所得控除（累計）: ' + fmtExact(c.idecoSaveTotal));
      lines.push('iDeCo 運用資産: ' + fmtExact(c.idecoFv) + '（運用益 ' + fmtExact(c.idecoGain) + ' → 非課税 ' + fmtExact(c.idecoGainSave) + '）');
      lines.push('新NISA 年 ' + fmtExact(c.nisaAnnual) + ' × ' + c.years + '年 → 資産 ' + fmtExact(c.nisaFv) + ' · 節税 ' + fmtExact(c.nisaSave));
      lines.push('合計お得額: ' + fmtExact(c.total));
    }
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    loadDefaults();
    syncForm();
    render();
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    toast(T.resetDone);
  }

  function toggleThemeBtn() {
    var next = htmlEl.dataset.theme === 'dark' ? 'light' : 'dark';
    htmlEl.dataset.theme = next;
    try { localStorage.setItem('web-tools:theme', next); } catch (e) {}
  }

  /* ---------- events ---------- */

  function bind() {
    var form = document.getElementById('calc-form');
    if (form) {
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      form.addEventListener('input', function (e) {
        var t = e.target;
        if (!t || !t.id) return;
        if (MODE === 'ko') {
          if (t.id === 'in-salary') { state.salary = num(t.value); syncChips('#salary-chips .chip', 'data-salary', state.salary); render(); }
          else if (t.id === 'in-pension') { state.pension = num(t.value); syncChips('#pension-chips .chip', 'data-pension', state.pension); render(); }
          else if (t.id === 'in-irp') { state.irp = num(t.value); syncChips('#irp-chips .chip', 'data-irp', state.irp); render(); }
          else if (t.id === 'in-isaannual') { state.isaAnnual = num(t.value); syncChips('#isaannual-chips .chip', 'data-isaannual', state.isaAnnual); render(); }
          else if (t.id === 'in-isayears') { state.isaYears = num(t.value); syncChips('#isayears-chips .chip', 'data-isayears', state.isaYears); render(); }
          else if (t.id === 'in-isareturn') { state.isaReturn = num(t.value); syncChips('#isareturn-chips .chip', 'data-isareturn', state.isaReturn); render(); }
          else if (t.id === 'in-isatransfer') { state.isaTransfer = num(t.value); syncChips('#isatransfer-chips .chip', 'data-isatransfer', state.isaTransfer); render(); }
        } else if (MODE === 'en') {
          if (t.id === 'in-income') { state.income = num(t.value); syncChips('#income-chips .chip', 'data-income', state.income); render(); }
          else if (t.id === 'in-invest') { state.invest = num(t.value); syncChips('#invest-chips .chip', 'data-invest', state.invest); render(); }
          else if (t.id === 'in-return') { state.ret = num(t.value); syncChips('#return-chips .chip', 'data-return', state.ret); render(); }
          else if (t.id === 'in-years') { state.years = num(t.value); syncChips('#years-chips .chip', 'data-years', state.years); render(); }
          else if (t.id === 'in-divyield') { state.divYield = num(t.value); syncChips('#divyield-chips .chip', 'data-divyield', state.divYield); render(); }
        } else {
          if (t.id === 'in-ideco') { state.idecoMonthly = num(t.value); syncChips('#ideco-chips .chip', 'data-ideco', state.idecoMonthly); render(); }
          else if (t.id === 'in-nisa') { state.nisa = num(t.value); syncChips('#nisa-chips .chip', 'data-nisa', state.nisa); render(); }
          else if (t.id === 'in-return') { state.ret = num(t.value); syncChips('#return-chips .chip', 'data-return', state.ret); render(); }
          else if (t.id === 'in-years') { state.years = num(t.value); syncChips('#years-chips .chip', 'data-years', state.years); render(); }
        }
      });
      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        if (t.name === 'isatype' && (t.value === 'general' || t.value === 'seomin')) {
          state.isaType = t.value;
          render();
        }
        if (t.id === 'in-currate') { state.curRate = t.value === 'auto' ? 'auto' : String(num(t.value)); render(); }
        if (t.id === 'in-retrate') { state.retRate = num(t.value); render(); }
        if (t.id === 'in-ltcg') { state.ltcg = num(t.value); render(); }
      });
    }

    function chipGroup(id, attr, apply) {
      var wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        apply(num(btn.getAttribute(attr)));
        syncForm();
        render();
      });
    }

    if (MODE === 'ko') {
      chipGroup('salary-chips', 'data-salary', function (v) { state.salary = v; });
      chipGroup('pension-chips', 'data-pension', function (v) { state.pension = v; });
      chipGroup('irp-chips', 'data-irp', function (v) { state.irp = v; });
      chipGroup('isaannual-chips', 'data-isaannual', function (v) { state.isaAnnual = v; });
      chipGroup('isayears-chips', 'data-isayears', function (v) { state.isaYears = v; });
      chipGroup('isareturn-chips', 'data-isareturn', function (v) { state.isaReturn = v; });
      chipGroup('isatransfer-chips', 'data-isatransfer', function (v) { state.isaTransfer = v; });
    } else if (MODE === 'en') {
      chipGroup('income-chips', 'data-income', function (v) { state.income = v; });
      chipGroup('invest-chips', 'data-invest', function (v) { state.invest = v; });
      chipGroup('return-chips', 'data-return', function (v) { state.ret = v; });
      chipGroup('years-chips', 'data-years', function (v) { state.years = v; });
      chipGroup('divyield-chips', 'data-divyield', function (v) { state.divYield = v; });
    } else {
      chipGroup('ideco-chips', 'data-ideco', function (v) { state.idecoMonthly = v; });
      chipGroup('inrate-chips', 'data-inrate', function (v) { state.inRate = v; });
      chipGroup('nisa-chips', 'data-nisa', function (v) { state.nisa = v; });
      chipGroup('return-chips', 'data-return', function (v) { state.ret = v; });
      chipGroup('years-chips', 'data-years', function (v) { state.years = v; });
    }

    var bReset = document.getElementById('btn-reset');
    if (bReset) bReset.addEventListener('click', resetAll);
    var bCopy = document.getElementById('btn-copy');
    if (bCopy) bCopy.addEventListener('click', function () { copyText(buildSummaryText(), T.copied); });
    var bLink = document.getElementById('btn-link');
    if (bLink) bLink.addEventListener('click', function () { copyText(shareUrl(), T.linkCopied); });
    var bTheme = document.getElementById('btn-theme');
    if (bTheme) bTheme.addEventListener('click', toggleThemeBtn);
  }

  function init() {
    loadStorage();
    readParams();
    syncForm();
    bind();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
