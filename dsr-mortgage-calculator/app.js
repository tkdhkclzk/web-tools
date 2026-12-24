/* DSR & Mortgage Affordability Calculator — shared logic (KO / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var lang = (htmlEl.lang || 'ko').toLowerCase();
  if (lang.indexOf('ja') === 0) lang = 'ja';
  else if (lang.indexOf('en') === 0) lang = 'en';
  else lang = 'ko';

  var CUR = { ko: 'KRW', en: 'USD', ja: 'JPY' }[lang];
  var STORAGE_KEY = 'dsr-calc:v1:' + lang;
  var MAX_DEBTS = 10;
  /* EN uses monthly debt payments (DTI convention); KO/JA use annual repayments. */
  var DEBT_MONTHLY = (lang === 'en');
  var INCOME_STEP = { ko: 10000000, en: 10000, ja: 1000000 }[lang];
  var DEBT_STEP = { ko: 100000, en: 50, ja: 10000 }[lang];

  var DEFAULTS = {
    ko: { income: 60000000, rate: 4.5, termYears: 30, method: 'annuity', stress: 1.2, dsrLimit: 40 },
    en: { income: 90000, rate: 6.5, termYears: 30, method: 'annuity', stress: 0.5, dsrLimit: 36 },
    ja: { income: 6000000, rate: 1.5, termYears: 35, method: 'annuity', stress: 1.0, dsrLimit: 35 }
  }[lang];

  var T = {
    ko: {
      method: { annuity: '원리금균등', equal: '원금균등', bullet: '만기일시' },
      maxLoanStress: '최대 대출 가능액 (스트레스 DSR 기준)',
      badgeDsr: 'DSR {v}%',
      badgeStress: '가산 +{v}%p',
      badgeStressNone: '가산 없음',
      badgeTerm: '{y}년 · {m}',
      caption: '스트레스 금리 <b>{sr}%</b> 적용 · 연간 원리금 상환 한도 <b>{avail}</b>',
      captionNoRoom: 'DSR 한도 {limit} − 기존 대출 {existing} = 추가 여력 {avail}',
      captionNoIncome: '연 소득을 입력하면 최대 대출 가능액을 계산합니다.',
      monthlyPay: '월 예상 상환액 (실제 금리)',
      monthlyPaySub: '실제 금리 {r}% 기준',
      monthlyAvgSub: '첫 달 {first} · 평균 {avg}',
      bulletPaySub: '이자만 납부 · 만기 원금 {p}',
      totalInterest: '총 이자 (실제 금리)',
      totalInterestSub: '{n}개월 · 총 상환액 {t}',
      baseLoan: '스트레스 미적용 한도',
      baseLoanSub: '가산금리 0%p 가정 (단순 DSR)',
      loanReduction: '스트레스 DSR로 줄어드는 한도',
      loanReductionSub: '단순 DSR 대비 −{pct}%',
      gaugeStress: '스트레스 금리 적용 DSR',
      gaugeActual: '실제 금리 기준 DSR',
      gaugeLimit: '한도 {v}%',
      noticeRoom: '실제 금리 기준 DSR은 <strong>{a}%</strong>로 한도 {l}%까지 <strong>{gap}%p</strong> 여유가 있습니다. 스트레스 금리를 더하면 한도 100%에 도달합니다.',
      noticeOver: '실제 금리 기준 DSR이 이미 한도 {l}%를 넘습니다({a}%).',
      noticeNoRoom: '기존 대출의 연간 원리금 상환액({e})이 DSR 한도({l})를 모두 차지해 새 대출 여력이 없습니다.',
      noticeNoIncome: '연 소득을 0보다 크게 입력해 주세요.',
      compareStressTag: '스트레스 DSR 적용',
      compareBaseTag: '스트레스 미적용 (단순 DSR)',
      compareStressBadge: '규제 기준 한도',
      compareBaseBadge: '가산금리 0%p 가정',
      compareRate: '적용 금리',
      compareMonthly: '월 상환액 (실제 금리)',
      compareAnnual: '연간 원리금 상환액',
      compareDiff: '한도 차이',
      compareMax: '최대 대출 가능액',
      compareNotice: '같은 소득·금리·기간에서 스트레스 금리 <b>{s}%p</b>를 더하면 최대 한도가 <b>{from}</b>에서 <b>{to}</b>으로 <b>{diff}</b> 줄어듭니다(약 {pct}%).',
      tableTitleCol: '연 소득',
      tableRateHead: '금리 {v}%',
      tableCurrent: '현재',
      tableNote: '세로: 연 소득 ±{inc}, 가로: 대출 금리 ±0.5%p. 값은 스트레스 금리(+{s}%p)를 더한 최대 대출 가능액이며, DSR 한도 {l}% · {y}년 · {m} · 기존 대출 연간 {e} 기준입니다.',
      debtRowLabel: '기존 대출 {n}',
      debtAriaType: '{n}번째 기존 대출 종류',
      debtAriaAmount: '{n}번째 기존 대출 연간 원리금 상환액',
      debtDel: '{n}번째 기존 대출 삭제',
      debtPlaceholder: '연간 원리금 상환액',
      debtTypes: ['신용대출', '자동차할부', '기타 주담대', '기타'],
      debtUnit: '원',
      maxDebt: '기존 대출은 최대 10개까지 추가할 수 있습니다.',
      copied: '결과를 복사했습니다.',
      linkCopied: '공유 링크를 복사했습니다.',
      copyFail: '복사에 실패했습니다.',
      resetDone: '기본값으로 초기화했습니다.',
      shareTail: '공유 링크',
      sumTitle: 'DSR·주택담보대출 한도 계산기',
      sumIncome: '연 소득',
      sumRate: '대출 금리',
      sumStress: '스트레스 가산금리',
      sumTerm: '기간·상환 방식',
      sumDsr: 'DSR 규제 한도',
      sumDebt: '기존 대출 연간 원리금 상환액',
      sumMaxStress: '최대 대출 가능액 (스트레스 DSR)',
      sumMaxBase: '최대 대출 가능액 (단순 DSR)',
      sumMonthly: '월 예상 상환액 (실제 금리)',
      sumInterest: '총 이자 (실제 금리)',
      sumDsrUse: 'DSR 사용률 (실제 금리 / 스트레스)',
      pctUnit: '%',
      ppUnit: '%p',
      yearUnit: '년'
    },
    en: {
      method: { annuity: 'Fixed P&I', equal: 'Equal principal', bullet: 'Interest-only' },
      maxLoanStress: 'Maximum mortgage (with stress buffer)',
      badgeDsr: 'DTI {v}%',
      badgeStress: 'Buffer +{v}%',
      badgeStressNone: 'No buffer',
      badgeTerm: '{y}-yr · {m}',
      caption: 'Qualified at <b>{sr}%</b> · Annual debt-service budget <b>{avail}</b>',
      captionNoRoom: 'DTI limit {limit} − existing debts {existing} = room {avail}',
      captionNoIncome: 'Enter your gross income to estimate the maximum mortgage.',
      monthlyPay: 'Estimated monthly P&I',
      monthlyPaySub: 'At your actual rate of {r}%',
      monthlyAvgSub: 'Month 1 {first} · average {avg}',
      bulletPaySub: 'Interest only · principal due at maturity {p}',
      totalInterest: 'Total interest',
      totalInterestSub: '{n} months · total repaid {t}',
      baseLoan: 'Maximum without stress buffer',
      baseLoanSub: '0% buffer (plain DTI)',
      loanReduction: 'Loan limit cut by the stress buffer',
      loanReductionSub: '−{pct}% vs. plain DTI',
      gaugeStress: 'DTI with stress buffer',
      gaugeActual: 'DTI at actual rate',
      gaugeLimit: 'Limit {v}%',
      noticeRoom: 'At your actual rate your DTI is <strong>{a}%</strong> — <strong>{gap}</strong> percentage points below the {l}% limit. With the stress buffer it hits 100% of the limit.',
      noticeOver: 'Your actual-rate DTI already exceeds the {l}% limit ({a}%).',
      noticeNoRoom: 'Existing debt payments ({e} a year) already use the whole {l}% DTI limit — no room for a new mortgage.',
      noticeNoIncome: 'Enter an income greater than 0.',
      compareStressTag: 'With stress buffer',
      compareBaseTag: 'Without stress buffer (plain DTI)',
      compareStressBadge: 'Qualifying limit',
      compareBaseBadge: '0% buffer assumed',
      compareRate: 'Qualifying rate',
      compareMonthly: 'Monthly P&I at actual rate',
      compareAnnual: 'Annual debt service',
      compareDiff: 'Limit difference',
      compareMax: 'Maximum mortgage',
      compareNotice: 'With the same income, rate and term, adding a <b>{s}%</b> stress buffer cuts the maximum mortgage from <b>{from}</b> to <b>{to}</b> — <b>{diff}</b> (about {pct}%).',
      tableTitleCol: 'Gross income',
      tableRateHead: 'Rate {v}%',
      tableCurrent: 'Now',
      tableNote: 'Rows: gross income ±{inc}; columns: interest rate ±0.5%. Cells show the maximum mortgage at a +{s}% stress buffer, with a {l}% DTI limit, {y}-year term, {m} and {e} a year of existing debt.',
      debtRowLabel: 'Debt {n}',
      debtAriaType: 'Debt {n} type',
      debtAriaAmount: 'Debt {n} monthly payment',
      debtDel: 'Remove debt {n}',
      debtPlaceholder: 'Monthly payment',
      debtTypes: ['Auto loan', 'Student loan', 'Credit card', 'Other'],
      debtUnit: '$',
      maxDebt: 'You can add up to 10 debts.',
      copied: 'Result copied.',
      linkCopied: 'Share link copied.',
      copyFail: 'Copy failed.',
      resetDone: 'Reset to defaults.',
      shareTail: 'Share link',
      sumTitle: 'Mortgage Affordability & DTI Limit Calculator',
      sumIncome: 'Gross annual income',
      sumRate: 'Interest rate',
      sumStress: 'Stress buffer',
      sumTerm: 'Term · repayment',
      sumDsr: 'DTI limit',
      sumDebt: 'Existing debt payments (year)',
      sumMaxStress: 'Maximum mortgage (with stress buffer)',
      sumMaxBase: 'Maximum mortgage (plain DTI)',
      sumMonthly: 'Estimated monthly P&I',
      sumInterest: 'Total interest',
      sumDsrUse: 'DTI usage (actual / with buffer)',
      pctUnit: '%',
      ppUnit: ' pts',
      yearUnit: ' yr'
    },
    ja: {
      method: { annuity: '元利均等', equal: '元金均等', bullet: '利息のみ' },
      maxLoanStress: '借入可能額（ストレス金利適用）',
      badgeDsr: '返済負担率 {v}%',
      badgeStress: '加算 +{v}%',
      badgeStressNone: '加算なし',
      badgeTerm: '{y}年 · {m}',
      caption: 'ストレス金利 <b>{sr}%</b> で審査 · 年間返済限度額 <b>{avail}</b>',
      captionNoRoom: '返済負担率上限 {limit} − 既存ローン {existing} = 余力 {avail}',
      captionNoIncome: '年収を入力すると借入可能額を計算します。',
      monthlyPay: '毎月の返済額（実際の金利）',
      monthlyPaySub: '実際の金利 {r}% の場合',
      monthlyAvgSub: '初月 {first} · 平均 {avg}',
      bulletPaySub: '利息のみ · 満期に元金 {p}',
      totalInterest: '総利息（実際の金利）',
      totalInterestSub: '{n}か月 · 総返済額 {t}',
      baseLoan: 'ストレス金利なしの借入可能額',
      baseLoanSub: '加算 0% の場合（通常の返済負担率）',
      loanReduction: 'ストレス金利で減る借入額',
      loanReductionSub: '通常比 −{pct}%',
      gaugeStress: 'ストレス金利適用の返済負担率',
      gaugeActual: '実際の金利の返済負担率',
      gaugeLimit: '上限 {v}%',
      noticeRoom: '実際の金利での返済負担率は <strong>{a}%</strong> で、上限 {l}% まで <strong>{gap}%</strong> の余裕があります。ストレス金利を加えると上限 100% に達します。',
      noticeOver: '実際の金利での返済負担率がすでに上限 {l}% を超えています（{a}%）。',
      noticeNoRoom: '既存ローンの年間返済額（{e}）が返済負担率上限（{l}）を使い切っているため、新規借入の余力がありません。',
      noticeNoIncome: '年収を 0 より大きく入力してください。',
      compareStressTag: 'ストレス金利を適用',
      compareBaseTag: 'ストレス金利なし（通常）',
      compareStressBadge: '審査上の上限',
      compareBaseBadge: '加算 0% を仮定',
      compareRate: '適用金利',
      compareMonthly: '毎月返済額（実際の金利）',
      compareAnnual: '年間返済額',
      compareDiff: '借入額の差',
      compareMax: '借入可能額',
      compareNotice: '同じ年収・金利・期間でストレス金利 <b>{s}%</b> を加えると、借入可能額は <b>{from}</b> から <b>{to}</b> へ <b>{diff}</b> 減ります（約 {pct}%）。',
      tableTitleCol: '年収',
      tableRateHead: '金利 {v}%',
      tableCurrent: '現在',
      tableNote: '縦：年収 ±{inc}、横：金利 ±0.5%。値はストレス金利（+{s}%）を加えた借入可能額で、返済負担率上限 {l}% · {y}年 · {m} · 既存ローン年間 {e} の場合です。',
      debtRowLabel: '既存ローン {n}',
      debtAriaType: '{n}件目の既存ローン種類',
      debtAriaAmount: '{n}件目の既存ローンの年間返済額',
      debtDel: '{n}件目の既存ローンを削除',
      debtPlaceholder: '年間返済額',
      debtTypes: ['自動車ローン', 'カードローン', '教育ローン', 'その他'],
      debtUnit: '円',
      maxDebt: '既存ローンは最大10件まで追加できます。',
      copied: '結果をコピーしました。',
      linkCopied: '共有リンクをコピーしました。',
      copyFail: 'コピーに失敗しました。',
      resetDone: '初期値に戻しました。',
      shareTail: '共有リンク',
      sumTitle: '住宅ローン借入可能額・返済負担率(DSR)シミュレーター',
      sumIncome: '年収（税込）',
      sumRate: '金利（年）',
      sumStress: 'ストレス金利加算',
      sumTerm: '期間・返済方式',
      sumDsr: '返済負担率の上限',
      sumDebt: '既存ローンの年間返済額',
      sumMaxStress: '借入可能額（ストレス金利適用）',
      sumMaxBase: '借入可能額（ストレスなし）',
      sumMonthly: '毎月の返済額（実際の金利）',
      sumInterest: '総利息（実際の金利）',
      sumDsrUse: '返済負担率（実際 / ストレス）',
      pctUnit: '%',
      ppUnit: '%',
      yearUnit: '年'
    }
  }[lang];

  var state = {
    income: DEFAULTS.income,
    rate: DEFAULTS.rate,
    termYears: DEFAULTS.termYears,
    method: DEFAULTS.method,
    stress: DEFAULTS.stress,
    dsrLimit: DEFAULTS.dsrLimit,
    debts: [{ type: 0, amount: '' }]
  };
  var calcCache = null;

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tf(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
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
    var r = Math.round(v * 100) / 100;
    return String(r);
  }

  function fmtRate(v) {
    return fmtNum(v, 2);
  }

  function fmtExact(v) {
    var a = Math.round(v);
    if (CUR === 'KRW') return fmtNum(a, 0) + '원';
    if (CUR === 'JPY') return fmtNum(a, 0) + '円';
    return '$' + fmtNum(a, 0);
  }

  function fmtCompact(v) {
    var a = Math.round(v);
    if (CUR === 'USD') return '$' + fmtNum(a, 0);
    if (CUR === 'KRW') {
      if (a >= 100000000) {
        var eok = Math.floor(a / 100000000);
        var man = Math.round((a - eok * 100000000) / 10000);
        if (man >= 10000) { eok += 1; man = 0; }
        return eok + '억' + (man ? ' ' + fmtNum(man, 0) + '만 원' : ' 원');
      }
      if (a >= 10000) return fmtNum(a / 10000, 0) + '만 원';
      return fmtNum(a, 0) + '원';
    }
    if (a >= 10000) return fmtNum(a / 10000, 0) + '万円';
    return fmtNum(a, 0) + '円';
  }

  function fmtShort(v) {
    var a = Math.round(v);
    if (a <= 0) return fmtCompact(0);
    if (CUR === 'USD') {
      if (a >= 1000000) return '$' + fmtNum(a / 1000000, 2) + 'M';
      if (a >= 1000) return '$' + fmtNum(Math.round(a / 1000), 0) + 'K';
      return '$' + fmtNum(a, 0);
    }
    if (CUR === 'KRW') {
      if (a >= 100000000) return fmtNum(a / 100000000, 2) + '억';
      if (a >= 10000) return fmtNum(Math.round(a / 10000), 0) + '만';
      return fmtNum(a, 0) + '원';
    }
    if (a >= 100000000) return fmtNum(a / 100000000, 2) + '億円';
    if (a >= 10000) return fmtNum(Math.round(a / 10000), 0) + '万円';
    return fmtNum(a, 0) + '円';
  }

  function moneyHTML(v) {
    var exact = fmtExact(v);
    if (CUR === 'USD') return '<span class="js-main">' + exact + '</span>';
    var comp = fmtCompact(v);
    if (comp === exact) return '<span class="js-main">' + comp + '</span>';
    return '<span class="js-main">' + comp + '</span><small class="js-sub">' + exact + '</small>';
  }

  /* ---------- DSR math ---------- */

  /* Monthly payment for an annuity (equal total payment) loan. */
  function annuityMonthly(principal, annualRatePct, months) {
    if (principal <= 0 || months <= 0) return 0;
    var i = annualRatePct / 100 / 12;
    if (i === 0) return principal / months;
    return principal * i / (1 - Math.pow(1 + i, -months));
  }

  /* Annual debt-service per 1 unit of principal, used for the DSR limit.
     - annuity: 12 x monthly payment at the qualifying (stress) rate
     - equal principal: first-year total (principal 12/n + interest on declining balance)
     - interest-only: principal amortised over min(term, 10) years + annual interest
       (DSR rules count a bullet loan's principal as repaid over up to 10 years) */
  function annualRepaymentFactor(ratePct, months, method) {
    var i = ratePct / 100 / 12;
    if (method === 'equal') {
      return 12 / months + i * (12 - 66 / months);
    }
    if (method === 'bullet') {
      var yrs = Math.min(months / 12, 10);
      return 1 / yrs + ratePct / 100;
    }
    if (i === 0) return 12 / months;
    return 12 * i / (1 - Math.pow(1 + i, -months));
  }

  function maxLoanFor(ratePct, months, method, availableAnnual) {
    if (availableAnnual <= 0) return 0;
    var f = annualRepaymentFactor(ratePct, months, method);
    if (f <= 0) return 0;
    return availableAnnual / f;
  }

  /* Payment details for a loan amount at the actual rate. */
  function paymentInfo(principal, annualRatePct, months, method) {
    if (principal <= 0 || months <= 0) {
      return { payment: 0, first: 0, avg: 0, totalInterest: 0, totalPaid: 0 };
    }
    var i = annualRatePct / 100 / 12;
    if (method === 'equal') {
      var monthlyPrincipal = principal / months;
      var first = monthlyPrincipal + principal * i;
      var totalInterest = principal * i * (months + 1) / 2;
      return {
        payment: first,
        first: first,
        avg: monthlyPrincipal + totalInterest / months,
        totalInterest: totalInterest,
        totalPaid: principal + totalInterest
      };
    }
    if (method === 'bullet') {
      var monthly = principal * i;
      var ti = monthly * months;
      return { payment: monthly, first: monthly, avg: monthly, totalInterest: ti, totalPaid: principal + ti };
    }
    var m = annuityMonthly(principal, annualRatePct, months);
    return { payment: m, first: m, avg: m, totalInterest: m * months - principal, totalPaid: m * months };
  }

  function existingAnnualTotal() {
    var sum = 0;
    state.debts.forEach(function (d) { sum += Math.max(0, num(d.amount)); });
    return DEBT_MONTHLY ? sum * 12 : sum;
  }

  function compute() {
    var income = Math.max(0, num(state.income));
    var rate = clamp(num(state.rate), 0, 30);
    var years = clamp(Math.round(num(state.termYears)), 1, 50);
    var months = years * 12;
    var method = (state.method === 'equal' || state.method === 'bullet') ? state.method : 'annuity';
    var stress = clamp(num(state.stress), 0, 15);
    var limitPct = clamp(num(state.dsrLimit), 1, 100);
    var stressRate = rate + stress;

    var existingAnnual = existingAnnualTotal();
    var annualLimit = income * limitPct / 100;
    var availableAnnual = Math.max(0, annualLimit - existingAnnual);

    var maxStress = maxLoanFor(stressRate, months, method, availableAnnual);
    var maxBase = maxLoanFor(rate, months, method, availableAnnual);

    var pay = paymentInfo(maxStress, rate, months, method);
    var payBase = paymentInfo(maxBase, rate, months, method);

    var annualStress = maxStress * annualRepaymentFactor(stressRate, months, method);
    var annualBase = maxStress * annualRepaymentFactor(rate, months, method);
    var dsrStressPct = income > 0 ? (existingAnnual + annualStress) / income * 100 : 0;
    var dsrActualPct = income > 0 ? (existingAnnual + annualBase) / income * 100 : 0;

    return {
      income: income, rate: rate, years: years, months: months, method: method,
      stress: stress, stressRate: stressRate, limitPct: limitPct,
      existingAnnual: existingAnnual, annualLimit: annualLimit, availableAnnual: availableAnnual,
      maxStress: maxStress, maxBase: maxBase,
      pay: pay, payBase: payBase,
      annualStress: annualStress, annualBase: annualBase,
      dsrStressPct: dsrStressPct, dsrActualPct: dsrActualPct,
      reduction: Math.max(0, maxBase - maxStress)
    };
  }

  /* ---------- rendering ---------- */

  function money(v) { return moneyHTML(v); }

  function renderSummary(c) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var html = '';
    html += '<div class="result-head"><span class="result-title">' + esc(T.maxLoanStress) + '</span><span class="badges">';
    html += '<span class="badge">' + esc(tf(T.badgeDsr, { v: fmtRate(c.limitPct) })) + '</span>';
    if (c.stress > 0) html += '<span class="badge">' + esc(tf(T.badgeStress, { v: fmtRate(c.stress) })) + '</span>';
    else html += '<span class="badge">' + esc(T.badgeStressNone) + '</span>';
    html += '<span class="badge">' + esc(tf(T.badgeTerm, { y: c.years, m: T.method[c.method] })) + '</span>';
    html += '</span></div>';

    if (c.income <= 0) {
      html += '<div class="result-total">' + money(0) + '</div>';
      html += '<p class="result-caption">' + esc(T.captionNoIncome) + '</p>';
      body.innerHTML = html + '<div class="notice notice-warn">' + esc(T.noticeNoIncome) + '</div>';
      return;
    }

    html += '<div class="result-total">' + money(c.maxStress) + '</div>';
    if (c.availableAnnual > 0) {
      html += '<p class="result-caption">' + tf(T.caption, {
        sr: fmtRate(c.stressRate),
        avail: esc(fmtCompact(c.availableAnnual))
      }) + '</p>';
    } else {
      html += '<p class="result-caption">' + tf(T.captionNoRoom, {
        limit: esc(fmtCompact(c.annualLimit)),
        existing: esc(fmtCompact(c.existingAnnual)),
        avail: esc(fmtCompact(0))
      }) + '</p>';
    }

    /* stat grid */
    html += '<dl class="stat-grid">';
    var paySub;
    if (c.method === 'equal') paySub = tf(T.monthlyAvgSub, { first: esc(fmtCompact(c.pay.first)), avg: esc(fmtCompact(c.pay.avg)) });
    else if (c.method === 'bullet') paySub = tf(T.bulletPaySub, { p: esc(fmtCompact(c.maxStress)) });
    else paySub = tf(T.monthlyPaySub, { r: fmtRate(c.rate) });
    html += '<div class="stat"><dt>' + esc(T.monthlyPay) + '</dt><dd>' + money(c.pay.payment) + '<span class="stat-sub">' + paySub + '</span></dd></div>';
    html += '<div class="stat"><dt>' + esc(T.totalInterest) + '</dt><dd>' + money(c.pay.totalInterest) + '<span class="stat-sub">' + tf(T.totalInterestSub, { n: c.months, t: esc(fmtCompact(c.pay.totalPaid)) }) + '</span></dd></div>';
    html += '<div class="stat"><dt>' + esc(T.baseLoan) + '</dt><dd>' + money(c.maxBase) + '<span class="stat-sub">' + esc(T.baseLoanSub) + '</span></dd></div>';
    var redPct = c.maxBase > 0 ? c.reduction / c.maxBase * 100 : 0;
    html += '<div class="stat"><dt>' + esc(T.loanReduction) + '</dt><dd class="' + (c.reduction > 0 ? 'loss-txt' : '') + '">' + (c.reduction > 0 ? '−' : '') + money(c.reduction) + '<span class="stat-sub">' + tf(T.loanReductionSub, { pct: fmtNum(redPct, 1) }) + '</span></dd></div>';
    html += '</dl>';

    /* DSR usage gauge */
    var stressW = clamp(c.dsrStressPct, 0, 100);
    var actualW = clamp(c.dsrActualPct, 0, 100);
    var limitPos = clamp(c.limitPct, 0, 100);
    html += '<div class="gauge">';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeStress) + '</span><span class="gauge-val">' + fmtNum(c.dsrStressPct, 1) + T.pctUnit + ' / ' + esc(tf(T.gaugeLimit, { v: fmtRate(c.limitPct) })) + '</span></div>';
    html += '<div class="gauge-track"><span class="gauge-fill gauge-avg" style="width:' + stressW.toFixed(1) + '%"></span><i class="gauge-limit" style="left:' + limitPos.toFixed(1) + '%"></i></div></div>';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeActual) + '</span><span class="gauge-val">' + fmtNum(c.dsrActualPct, 1) + T.pctUnit + '</span></div>';
    html += '<div class="gauge-track"><span class="gauge-fill ' + (c.dsrActualPct > c.limitPct ? 'gauge-loss' : 'gauge-profit') + '" style="width:' + actualW.toFixed(1) + '%"></span><i class="gauge-limit" style="left:' + limitPos.toFixed(1) + '%"></i></div></div>';
    html += '</div>';

    if (c.availableAnnual <= 0) {
      html += '<div class="notice notice-warn"><strong>' + tf(T.noticeNoRoom, {
        e: esc(fmtCompact(c.existingAnnual)),
        l: fmtRate(c.limitPct) + T.pctUnit
      }) + '</strong></div>';
    } else if (c.dsrActualPct > c.limitPct) {
      html += '<div class="notice notice-warn">' + tf(T.noticeOver, { l: fmtRate(c.limitPct), a: fmtNum(c.dsrActualPct, 1) + T.pctUnit }) + '</div>';
    } else {
      var gap = Math.max(0, c.limitPct - c.dsrActualPct);
      html += '<div class="notice notice-ok">' + tf(T.noticeRoom, {
        a: fmtNum(c.dsrActualPct, 1),
        l: fmtRate(c.limitPct),
        gap: fmtNum(gap, 1)
      }) + '</div>';
    }
    body.innerHTML = html;
  }

  function renderCompare(c) {
    var wrap = document.getElementById('compare-body');
    if (!wrap) return;
    if (c.income <= 0) { wrap.innerHTML = '<p class="compare-note">' + esc(T.noticeNoIncome) + '</p>'; return; }
    var html = '<div class="compare-grid compare-2">';
    html += '<div class="compare-card is-static is-current">';
    html += '<span class="compare-years">' + esc(T.compareStressTag) + ' · ' + esc(T.compareStressBadge) + '</span>';
    html += '<strong class="compare-total">' + money(c.maxStress) + '</strong>';
    html += '<span class="compare-real">' + esc(T.compareMax) + '</span>';
    html += '<div class="compare-rows">';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareRate) + '</span><span class="cv">' + fmtRate(c.stressRate) + '%</span></div>';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareMonthly) + '</span><span class="cv">' + esc(fmtCompact(c.pay.payment)) + '</span></div>';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareAnnual) + '</span><span class="cv">' + esc(fmtCompact(c.annualStress)) + '</span></div>';
    html += '</div></div>';

    html += '<div class="compare-card is-static">';
    html += '<span class="compare-years">' + esc(T.compareBaseTag) + ' · ' + esc(T.compareBaseBadge) + '</span>';
    html += '<strong class="compare-total">' + money(c.maxBase) + '</strong>';
    html += '<span class="compare-real">' + esc(T.compareMax) + '</span>';
    html += '<div class="compare-rows">';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareRate) + '</span><span class="cv">' + fmtRate(c.rate) + '%</span></div>';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareMonthly) + '</span><span class="cv">' + esc(fmtCompact(c.payBase.payment)) + '</span></div>';
    html += '<div class="compare-row"><span class="ck">' + esc(T.compareDiff) + '</span><span class="cv profit-txt">+' + esc(fmtCompact(c.reduction)) + '</span></div>';
    html += '</div></div></div>';

    if (c.reduction > 0) {
      var pct = c.maxBase > 0 ? c.reduction / c.maxBase * 100 : 0;
      html += '<p class="compare-note">' + tf(T.compareNotice, {
        s: fmtRate(c.stress),
        from: esc(fmtCompact(c.maxBase)),
        to: esc(fmtCompact(c.maxStress)),
        diff: esc(fmtCompact(c.reduction)),
        pct: fmtNum(pct, 1)
      }) + '</p>';
    } else if (c.stress === 0) {
      html += '<p class="compare-note">' + esc(T.badgeStressNone) + '</p>';
    }
    wrap.innerHTML = html;
  }

  function renderTable(c) {
    var wrap = document.getElementById('limit-table-wrap');
    if (!wrap) return;
    if (c.income <= 0) { wrap.innerHTML = '<p class="compare-note">' + esc(T.noticeNoIncome) + '</p>'; return; }

    var step = INCOME_STEP;
    var incomes, rates;
    if (c.income - step > 0) incomes = [c.income - step, c.income, c.income + step];
    else incomes = [c.income, c.income + step, c.income + step * 2];
    rates = [Math.max(0, c.rate - 0.5), c.rate, c.rate + 0.5];

    function loanFor(incomeVar, rateVar) {
      var annualLimit = incomeVar * c.limitPct / 100;
      var avail = Math.max(0, annualLimit - c.existingAnnual);
      return maxLoanFor(rateVar + c.stress, c.months, c.method, avail);
    }

    var html = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr><th>' + esc(T.tableTitleCol) + '</th>';
    rates.forEach(function (rv) {
      var cur = Math.abs(rv - c.rate) < 0.001;
      html += '<th class="' + (cur ? 'is-cur' : '') + '">' + esc(tf(T.tableRateHead, { v: fmtRate(rv) })) + '</th>';
    });
    html += '</tr></thead><tbody>';
    incomes.forEach(function (iv) {
      var rowCur = Math.abs(iv - c.income) < 0.5;
      html += '<tr' + (rowCur ? ' class="is-current"' : '') + '><th>' + esc(fmtCompact(iv)) + '</th>';
      rates.forEach(function (rv) {
        var cur = rowCur && Math.abs(rv - c.rate) < 0.001;
        var val = loanFor(iv, rv);
        html += '<td class="' + (cur ? 'is-cur' : '') + '" title="' + esc(fmtExact(val)) + '">' + esc(fmtShort(val));
        if (cur) html += '<span class="cell-badge">' + esc(T.tableCurrent) + '</span>';
        html += '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    html += '<p class="field-help">' + tf(T.tableNote, {
      inc: esc(fmtCompact(step)),
      s: fmtRate(c.stress),
      l: fmtRate(c.limitPct),
      y: c.years,
      m: esc(T.method[c.method]),
      e: esc(fmtCompact(c.existingAnnual))
    }) + '</p>';
    wrap.innerHTML = html;
  }

  function render() {
    calcCache = compute();
    renderSummary(calcCache);
    renderCompare(calcCache);
    renderTable(calcCache);
    saveState();
    updateUrl();
  }

  /* ---------- debt rows ---------- */

  function rebuildDebtRows() {
    var wrap = document.getElementById('debt-rows');
    if (!wrap) return;
    var html = '';
    state.debts.forEach(function (d, i) {
      html += '<div class="buy-row debt-row" data-i="' + i + '">';
      html += '<div class="buy-row-head"><span class="row-num">' + esc(tf(T.debtRowLabel, { n: i + 1 })) + '</span>';
      html += '<select class="debt-type" aria-label="' + esc(tf(T.debtAriaType, { n: i + 1 })) + '">';
      T.debtTypes.forEach(function (name, ti) {
        html += '<option value="' + ti + '"' + (ti === d.type ? ' selected' : '') + '>' + esc(name) + '</option>';
      });
      html += '</select>';
      html += '<button type="button" class="row-del" data-del="' + i + '" aria-label="' + esc(tf(T.debtDel, { n: i + 1 })) + '">×</button></div>';
      html += '<div class="input-unit"><input class="debt-amount" type="number" min="0" step="' + DEBT_STEP + '" inputmode="numeric" autocomplete="off" placeholder="' + esc(T.debtPlaceholder) + '" value="' + esc(d.amount) + '" aria-label="' + esc(tf(T.debtAriaAmount, { n: i + 1 })) + '"><span class="unit">' + esc(T.debtUnit) + '</span></div>';
      html += '</div>';
    });
    wrap.innerHTML = html;
    var addBtn = document.getElementById('btn-add-debt');
    if (addBtn) addBtn.disabled = state.debts.length >= MAX_DEBTS;
  }

  /* ---------- form sync ---------- */

  function setInputValue(id, v) {
    var el = document.getElementById(id);
    if (!el) return;
    if (document.activeElement === el && el.type === 'number') return;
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
    setInputValue('in-income', state.income);
    setInputValue('in-rate', state.rate);
    setInputValue('in-term', state.termYears);
    setInputValue('in-stress', state.stress);
    setInputValue('in-dsrlimit', state.dsrLimit);
    syncChips('#income-chips .chip', 'data-income', num(state.income));
    syncChips('#rate-chips .chip', 'data-rate', num(state.rate));
    syncChips('#stress-chips .chip', 'data-stress', num(state.stress));
    syncChips('#dsr-chips .chip', 'data-dsr', num(state.dsrLimit));
    var tabs = document.querySelectorAll('#term-tabs .tab');
    for (var i = 0; i < tabs.length; i++) {
      var y = parseFloat(tabs[i].getAttribute('data-years'));
      var on = Math.abs(y - num(state.termYears)) < 0.001;
      tabs[i].classList.toggle('is-active', on);
      tabs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var radios = document.querySelectorAll('input[name="method"]');
    for (var j = 0; j < radios.length; j++) {
      radios[j].checked = (radios[j].value === state.method);
    }
  }

  function readInputs() {
    var el;
    el = document.getElementById('in-income');
    if (el) state.income = num(el.value);
    el = document.getElementById('in-rate');
    if (el) state.rate = num(el.value);
    el = document.getElementById('in-term');
    if (el) state.termYears = num(el.value);
    el = document.getElementById('in-stress');
    if (el) state.stress = num(el.value);
    el = document.getElementById('in-dsrlimit');
    if (el) state.dsrLimit = num(el.value);
  }

  /* ---------- storage & URL ---------- */

  var urlTimer = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        income: state.income,
        rate: state.rate,
        termYears: state.termYears,
        method: state.method,
        stress: state.stress,
        dsrLimit: state.dsrLimit,
        debts: state.debts.map(function (d) { return { type: d.type, amount: String(d.amount) }; })
      }));
    } catch (e) {}
  }

  function loadStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return false;
      if (o.income != null) state.income = num(o.income);
      if (o.rate != null) state.rate = num(o.rate);
      if (o.termYears != null) state.termYears = num(o.termYears);
      if (o.method === 'annuity' || o.method === 'equal' || o.method === 'bullet') state.method = o.method;
      if (o.stress != null) state.stress = num(o.stress);
      if (o.dsrLimit != null) state.dsrLimit = num(o.dsrLimit);
      if (Array.isArray(o.debts) && o.debts.length) {
        state.debts = o.debts.slice(0, MAX_DEBTS).map(function (d) {
          return { type: clamp(Math.round(num(d.type)), 0, T.debtTypes.length - 1), amount: d.amount != null ? String(d.amount) : '' };
        });
      }
      return true;
    } catch (e) { return false; }
  }

  function stateToParams() {
    var p = [];
    p.push('i=' + Math.round(num(state.income)));
    p.push('r=' + trimNum(num(state.rate)));
    p.push('y=' + Math.round(num(state.termYears)));
    p.push('m=' + state.method);
    p.push('s=' + trimNum(num(state.stress)));
    p.push('d=' + trimNum(num(state.dsrLimit)));
    var debts = state.debts.filter(function (d) { return num(d.amount) > 0; });
    if (debts.length) {
      p.push('e=' + debts.map(function (d) { return Math.round(num(d.type)) + ':' + Math.round(num(d.amount)); }).join(','));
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
    if (q.has('i')) { state.income = Math.max(0, num(q.get('i'))); touched = true; }
    if (q.has('r')) { state.rate = clamp(num(q.get('r')), 0, 30); touched = true; }
    if (q.has('y')) { state.termYears = clamp(Math.round(num(q.get('y'))), 1, 50); touched = true; }
    if (q.has('m')) {
      var mv = (q.get('m') || '').toLowerCase();
      if (mv === 'annuity' || mv === 'equal' || mv === 'bullet') { state.method = mv; touched = true; }
    }
    if (q.has('s')) { state.stress = clamp(num(q.get('s')), 0, 15); touched = true; }
    if (q.has('d')) { state.dsrLimit = clamp(num(q.get('d')), 1, 100); touched = true; }
    if (q.has('e')) {
      var parts = (q.get('e') || '').split(',');
      var debts = [];
      parts.forEach(function (seg) {
        var kv = seg.split(':');
        if (kv.length === 2) {
          debts.push({ type: clamp(Math.round(num(kv[0])), 0, T.debtTypes.length - 1), amount: String(Math.max(0, Math.round(num(kv[1])))) });
        }
      });
      if (debts.length) { state.debts = debts.slice(0, MAX_DEBTS); touched = true; }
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
    }, 200);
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
    var lines = [];
    lines.push(T.sumTitle);
    lines.push(T.sumIncome + ': ' + fmtExact(c.income));
    lines.push(T.sumRate + ': ' + fmtRate(c.rate) + '% · ' + T.sumStress + ': +' + fmtRate(c.stress) + T.ppUnit + ' (' + fmtRate(c.stressRate) + '%)');
    lines.push(T.sumTerm + ': ' + c.years + T.yearUnit + ' · ' + T.method[c.method]);
    lines.push(T.sumDsr + ': ' + fmtRate(c.limitPct) + '%');
    lines.push(T.sumDebt + ': ' + fmtExact(c.existingAnnual));
    lines.push(T.sumMaxStress + ': ' + fmtExact(c.maxStress) + (fmtCompact(c.maxStress) !== fmtExact(c.maxStress) ? ' (' + fmtCompact(c.maxStress) + ')' : ''));
    lines.push(T.sumMaxBase + ': ' + fmtExact(c.maxBase) + (fmtCompact(c.maxBase) !== fmtExact(c.maxBase) ? ' (' + fmtCompact(c.maxBase) + ')' : ''));
    lines.push(T.sumMonthly + ': ' + fmtExact(c.pay.payment));
    lines.push(T.sumInterest + ': ' + fmtExact(c.pay.totalInterest));
    lines.push(T.sumDsrUse + ': ' + fmtNum(c.dsrActualPct, 1) + '% / ' + fmtNum(c.dsrStressPct, 1) + '%');
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state.income = DEFAULTS.income;
    state.rate = DEFAULTS.rate;
    state.termYears = DEFAULTS.termYears;
    state.method = DEFAULTS.method;
    state.stress = DEFAULTS.stress;
    state.dsrLimit = DEFAULTS.dsrLimit;
    state.debts = [{ type: 0, amount: '' }];
    syncForm();
    rebuildDebtRows();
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
        if (t.id === 'in-income') { state.income = num(t.value); syncChips('#income-chips .chip', 'data-income', state.income); render(); }
        else if (t.id === 'in-rate') { state.rate = num(t.value); syncChips('#rate-chips .chip', 'data-rate', state.rate); render(); }
        else if (t.id === 'in-term') { state.termYears = num(t.value); syncTabs(); render(); }
        else if (t.id === 'in-stress') { state.stress = num(t.value); syncChips('#stress-chips .chip', 'data-stress', state.stress); render(); }
        else if (t.id === 'in-dsrlimit') { state.dsrLimit = num(t.value); syncChips('#dsr-chips .chip', 'data-dsr', state.dsrLimit); render(); }
      });
      form.addEventListener('change', function (e) {
        var t = e.target;
        if (t && t.name === 'method') {
          state.method = t.value;
          render();
        }
      });
    }

    function syncTabs() {
      var tabs = document.querySelectorAll('#term-tabs .tab');
      for (var i = 0; i < tabs.length; i++) {
        var on = Math.abs(parseFloat(tabs[i].getAttribute('data-years')) - num(state.termYears)) < 0.001;
        tabs[i].classList.toggle('is-active', on);
        tabs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }

    var incomeChips = document.getElementById('income-chips');
    if (incomeChips) {
      incomeChips.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        state.income = num(btn.getAttribute('data-income'));
        syncForm();
        render();
      });
    }
    var rateChips = document.getElementById('rate-chips');
    if (rateChips) {
      rateChips.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        state.rate = num(btn.getAttribute('data-rate'));
        syncForm();
        render();
      });
    }
    var stressChips = document.getElementById('stress-chips');
    if (stressChips) {
      stressChips.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        state.stress = num(btn.getAttribute('data-stress'));
        syncForm();
        render();
      });
    }
    var dsrChips = document.getElementById('dsr-chips');
    if (dsrChips) {
      dsrChips.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        state.dsrLimit = num(btn.getAttribute('data-dsr'));
        syncForm();
        render();
      });
    }
    var termTabs = document.getElementById('term-tabs');
    if (termTabs) {
      termTabs.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.tab') : null;
        if (!btn) return;
        state.termYears = num(btn.getAttribute('data-years'));
        syncForm();
        render();
      });
    }

    var debtWrap = document.getElementById('debt-rows');
    if (debtWrap) {
      debtWrap.addEventListener('input', function (e) {
        var t = e.target;
        var row = t && t.closest ? t.closest('.debt-row') : null;
        if (!row || !t.classList.contains('debt-amount')) return;
        var i = parseInt(row.getAttribute('data-i'), 10);
        if (!state.debts[i]) return;
        state.debts[i].amount = t.value;
        render();
      });
      debtWrap.addEventListener('change', function (e) {
        var t = e.target;
        var row = t && t.closest ? t.closest('.debt-row') : null;
        if (!row || !t.classList.contains('debt-type')) return;
        var i = parseInt(row.getAttribute('data-i'), 10);
        if (!state.debts[i]) return;
        state.debts[i].type = parseInt(t.value, 10) || 0;
        render();
      });
      debtWrap.addEventListener('click', function (e) {
        var del = e.target && e.target.closest ? e.target.closest('.row-del') : null;
        if (!del) return;
        var i = parseInt(del.getAttribute('data-del'), 10);
        if (isNaN(i)) return;
        state.debts.splice(i, 1);
        if (!state.debts.length) state.debts.push({ type: 0, amount: '' });
        rebuildDebtRows();
        render();
      });
    }
    var addDebt = document.getElementById('btn-add-debt');
    if (addDebt) {
      addDebt.addEventListener('click', function () {
        if (state.debts.length >= MAX_DEBTS) { toast(T.maxDebt); return; }
        state.debts.push({ type: 0, amount: '' });
        rebuildDebtRows();
        render();
      });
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
    rebuildDebtRows();
    bind();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
