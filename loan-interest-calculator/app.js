/* Loan Interest Calculator — shared logic (KO / ZH-Hans / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var lang = (htmlEl.lang || 'ko').toLowerCase();
  if (lang.indexOf('zh') === 0) lang = 'zh';
  else if (lang.indexOf('ja') === 0) lang = 'ja';
  else if (lang.indexOf('en') === 0) lang = 'en';
  else lang = 'ko';

  var CUR = { ko: 'KRW', zh: 'CNY', en: 'USD', ja: 'JPY' }[lang];
  var STORAGE_KEY = 'loan-calc:v1:' + lang;
  var DISPLAY_KEY = 'loan-calc:display';

  var T = {
    ko: {
      item: '구분',
      method: { annuity: '원리금균등', equal: '원금균등', bullet: '만기일시' },
      tag: { annuity: '매달 일정한 상환액', equal: '원금을 매달 균등하게', bullet: '만기까지 이자만 납부' },
      first: '첫 달 상환액',
      avg: '평균 월 상환액',
      interest: '총 이자',
      total: '총 상환액',
      vsLowest: '이자 최저 대비',
      lowest: '이자 최저',
      selected: '선택한 방식',
      prepayTitle: '중도상환 효과',
      savedInterest: '절감 이자',
      prepayFee: '중도상환 수수료',
      netSaved: '순 절감액',
      shortened: '단축 기간',
      newInterest: '중도상환 후 총 이자',
      payoffMonth: '상환 완료 시점',
      appliedNote: '요청 금액이 잔여 원금을 넘어 {amt}만 반영했습니다.',
      bulletNote: '만기일시는 만기까지 이자만 내는 방식이라 기간은 줄지 않고 이자만 줄어듭니다.',
      zeroNote: '이 시점에 남은 원금이 없어 중도상환 효과가 없습니다.',
      graceRow: '거치기간 월 이자',
      firstAfterGrace: '거치 종료 후 첫 상환액',
      detailTitle: '선택한 방식 상세',
      cmpTitle: '방식별 비교표',
      baseNote: '※ 중도상환을 제외한 기본 상환 기준입니다.',
      rowMonth: '회차',
      rowYear: '연차',
      rowPayment: '상환액',
      rowPrincipal: '원금',
      rowInterest: '이자',
      rowBalance: '잔여 원금',
      rowYearEnd: '기말 잔여 원금',
      prepayTag: '중도상환',
      monthUnit: '개월',
      chartPrincipal: '원금',
      chartInterest: '이자',
      chartPrepay: '중도상환 반영 (선택 방식)',
      chartAria: '세 가지 상환 방식의 잔여 원금 추이 선 그래프',
      barAria: '세 가지 상환 방식의 총 상환액 구성 막대 비교',
      schedMeta: '총 {n}개월 · 첫 달 상환액 {first} · 총 이자 {interest}',
      schedMetaPrepay: '중도상환 반영 · 총 {n}개월 · 절감 이자 {saved} · 단축 {shortened}',
      copied: '결과를 복사했습니다.',
      linkCopied: '공유 링크를 복사했습니다.',
      copyFail: '복사에 실패했습니다.',
      csvDone: 'CSV 파일을 내려받았습니다.',
      resetDone: '기본값으로 초기화했습니다.',
      unitToCompact: '만원 단위로 보기',
      unitToExact: '원 단위로 보기',
      shareTail: '공유 링크',
      csvName: '대출이자-상환스케줄',
      sum: { title: '대출이자 계산기', principal: '대출 원금', rate: '연 이자율', term: '기간', grace: '거치기간', method: '상환 방식', prepay: '중도상환' }
    },
    zh: {
      item: '项目',
      method: { annuity: '等额本息', equal: '等额本金', bullet: '到期还本' },
      tag: { annuity: '每月还款额相同', equal: '每月偿还等额本金', bullet: '到期前只付利息' },
      first: '首月月供',
      avg: '月均还款',
      interest: '总利息',
      total: '总还款额',
      vsLowest: '较最低利息',
      lowest: '利息最低',
      selected: '所选方式',
      prepayTitle: '提前还款效果',
      savedInterest: '节省利息',
      prepayFee: '提前还款手续费',
      netSaved: '净节省',
      shortened: '缩短期限',
      newInterest: '提前还款后总利息',
      payoffMonth: '还清时点',
      appliedNote: '申请金额超过剩余本金，实际按 {amt} 计算。',
      bulletNote: '到期还本方式在到期前只付利息，因此期限不会缩短，只会减少利息。',
      zeroNote: '该时点已无剩余本金，提前还款没有效果。',
      graceRow: '宽限期月利息',
      firstAfterGrace: '宽限期后首月还款',
      detailTitle: '所选方式详情',
      cmpTitle: '方式对比表',
      baseNote: '※ 以上为未计入提前还款的基本还款结果。',
      rowMonth: '期数',
      rowYear: '年度',
      rowPayment: '还款额',
      rowPrincipal: '本金',
      rowInterest: '利息',
      rowBalance: '剩余本金',
      rowYearEnd: '年末剩余本金',
      prepayTag: '提前还款',
      monthUnit: '个月',
      chartPrincipal: '本金',
      chartInterest: '利息',
      chartPrepay: '已计入提前还款（所选方式）',
      chartAria: '三种还款方式的剩余本金走势折线图',
      barAria: '三种还款方式的总还款额构成条形对比',
      schedMeta: '共 {n} 个月 · 首月月供 {first} · 总利息 {interest}',
      schedMetaPrepay: '已计入提前还款 · 共 {n} 个月 · 节省利息 {saved} · 缩短 {shortened}',
      copied: '已复制结果。',
      linkCopied: '已复制分享链接。',
      copyFail: '复制失败。',
      csvDone: 'CSV 文件已下载。',
      resetDone: '已恢复默认值。',
      unitToCompact: '以万元显示',
      unitToExact: '以元显示',
      shareTail: '分享链接',
      csvName: '贷款利息-还款计划',
      sum: { title: '贷款利息计算器', principal: '贷款本金', rate: '年利率', term: '期限', grace: '宽限期', method: '还款方式', prepay: '提前还款' }
    },
    en: {
      item: 'Item',
      method: { annuity: 'Annuity', equal: 'Equal principal', bullet: 'Bullet' },
      tag: { annuity: 'Same payment every month', equal: 'Equal principal each month', bullet: 'Interest only until maturity' },
      first: 'First payment',
      avg: 'Average monthly payment',
      interest: 'Total interest',
      total: 'Total repayment',
      vsLowest: 'Vs. lowest interest',
      lowest: 'Lowest interest',
      selected: 'Selected method',
      prepayTitle: 'Prepayment effect',
      savedInterest: 'Interest saved',
      prepayFee: 'Prepayment fee',
      netSaved: 'Net savings',
      shortened: 'Term shortened',
      newInterest: 'Total interest after prepayment',
      payoffMonth: 'Paid off at',
      appliedNote: 'The requested amount exceeded the remaining balance; {amt} was applied.',
      bulletNote: 'With bullet repayment, only interest is paid until maturity, so the term is not shortened — only interest is reduced.',
      zeroNote: 'There is no remaining balance at this point, so prepayment has no effect.',
      graceRow: 'Monthly interest during grace',
      firstAfterGrace: 'First payment after grace',
      detailTitle: 'Selected method details',
      cmpTitle: 'Method comparison table',
      baseNote: '* Based on the base schedule without prepayment.',
      rowMonth: 'Month',
      rowYear: 'Year',
      rowPayment: 'Payment',
      rowPrincipal: 'Principal',
      rowInterest: 'Interest',
      rowBalance: 'Remaining balance',
      rowYearEnd: 'Year-end balance',
      prepayTag: 'Prepayment',
      monthUnit: ' months',
      chartPrincipal: 'Principal',
      chartInterest: 'Interest',
      chartPrepay: 'With prepayment (selected)',
      chartAria: 'Line chart of remaining balance over time for the three repayment methods',
      barAria: 'Stacked bar chart comparing total repayment across the three methods',
      schedMeta: '{n} months · first payment {first} · total interest {interest}',
      schedMetaPrepay: 'Prepayment included · {n} months · interest saved {saved} · shortened {shortened}',
      copied: 'Result copied.',
      linkCopied: 'Share link copied.',
      copyFail: 'Copy failed.',
      csvDone: 'CSV file downloaded.',
      resetDone: 'Reset to defaults.',
      unitToCompact: 'Show in thousands',
      unitToExact: 'Show exact amounts',
      shareTail: 'Share link',
      csvName: 'loan-interest-schedule',
      sum: { title: 'Loan Interest Calculator', principal: 'Loan amount', rate: 'Annual rate', term: 'Term', grace: 'Grace period', method: 'Repayment method', prepay: 'Prepayment' }
    },
    ja: {
      item: '項目',
      method: { annuity: '元利均等', equal: '元金均等', bullet: '満期一括' },
      tag: { annuity: '毎月の返済額が一定', equal: '元金を毎月均等に返済', bullet: '満期まで利息のみ' },
      first: '初回返済額',
      avg: '平均月額返済',
      interest: '総利息',
      total: '総返済額',
      vsLowest: '最少利息との差',
      lowest: '利息最少',
      selected: '選択中の方式',
      prepayTitle: '繰上返済の効果',
      savedInterest: '軽減利息',
      prepayFee: '繰上返済手数料',
      netSaved: '純軽減額',
      shortened: '短縮期間',
      newInterest: '繰上返済後の総利息',
      payoffMonth: '完済時点',
      appliedNote: '希望額が残高を超えたため {amt} のみ反映しました。',
      bulletNote: '満期一括は満期まで利息のみを支払う方式のため、期間は短縮されず利息だけが減ります。',
      zeroNote: 'この時点で残高がないため、繰上返済の効果はありません。',
      graceRow: '据置期間の月利息',
      firstAfterGrace: '据置終了後の初回返済額',
      detailTitle: '選択した方式の詳細',
      cmpTitle: '方式別比較表',
      baseNote: '※ 繰上返済を含まない基本の返済条件です。',
      rowMonth: '回数',
      rowYear: '年目',
      rowPayment: '返済額',
      rowPrincipal: '元金',
      rowInterest: '利息',
      rowBalance: '残高',
      rowYearEnd: '年末残高',
      prepayTag: '繰上返済',
      monthUnit: 'か月',
      chartPrincipal: '元金',
      chartInterest: '利息',
      chartPrepay: '繰上返済反映（選択方式）',
      chartAria: '3つの返済方式の残高推移の折れ線グラフ',
      barAria: '3つの返済方式の総返済額の内訳を比較する棒グラフ',
      schedMeta: '計 {n}か月 · 初回返済額 {first} · 総利息 {interest}',
      schedMetaPrepay: '繰上返済反映 · 計 {n}か月 · 利息軽減 {saved} · 短縮 {shortened}',
      copied: '結果をコピーしました。',
      linkCopied: '共有リンクをコピーしました。',
      copyFail: 'コピーに失敗しました。',
      csvDone: 'CSVファイルをダウンロードしました。',
      resetDone: '初期値に戻しました。',
      unitToCompact: '万円単位で表示',
      unitToExact: '円単位で表示',
      shareTail: '共有リンク',
      csvName: 'ローン利息-返済予定表',
      sum: { title: 'ローン利息計算機', principal: '借入額', rate: '年利', term: '期間', grace: '据置期間', method: '返済方式', prepay: '繰上返済' }
    }
  }[lang];

  /* ---------- formatting ---------- */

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

  function fmtExact(v) {
    var n = Math.round(v);
    if (CUR === 'KRW') return fmtNum(n, 0) + '원';
    if (CUR === 'CNY') return '¥' + fmtNum(n, 0);
    if (CUR === 'JPY') return fmtNum(n, 0) + '円';
    return '$' + fmtNum(n, 0);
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
    if (CUR === 'CNY') {
      if (a >= 10000) return fmtNum(a / 10000, 2) + '万元';
      return fmtNum(a, 0) + '元';
    }
    if (a >= 10000) return fmtNum(a / 10000, 1) + '万円';
    return fmtNum(a, 0) + '円';
  }

  var DISPLAY = 'compact';
  try {
    var savedDisplay = localStorage.getItem(DISPLAY_KEY);
    if (savedDisplay === 'exact' || savedDisplay === 'compact') DISPLAY = savedDisplay;
  } catch (e) {}
  if (CUR === 'USD') DISPLAY = 'exact';

  function disp(v) {
    return (DISPLAY === 'exact' || CUR === 'USD') ? fmtExact(v) : fmtCompact(v);
  }

  function moneyHTML(v) {
    var exact = fmtExact(v);
    if (DISPLAY === 'exact' || CUR === 'USD') return '<span class="js-main">' + exact + '</span>';
    var comp = fmtCompact(v);
    if (comp === exact) return '<span class="js-main">' + comp + '</span>';
    return '<span class="js-main">' + comp + '</span><small class="js-sub">' + exact + '</small>';
  }

  function fmtAxis(v) {
    var a = Math.round(v);
    if (CUR === 'USD') {
      if (a >= 1000000) return '$' + fmtNum(a / 1000000, 1) + 'M';
      if (a >= 1000) return '$' + fmtNum(a / 1000, 0) + 'K';
      return '$' + a;
    }
    if (CUR === 'KRW') {
      if (a >= 100000000) return fmtNum(a / 100000000, 2) + '억';
      if (a >= 10000) return fmtNum(a / 10000, 0) + '만';
      return fmtNum(a, 0);
    }
    if (a >= 10000) return fmtNum(a / 10000, 1) + '万';
    return fmtNum(a, 0);
  }

  function dur(m) {
    m = Math.max(0, Math.round(m));
    var y = Math.floor(m / 12), r = m % 12;
    var s;
    if (lang === 'ko') s = (y ? y + '년 ' : '') + (r || !y ? r + '개월' : '');
    else if (lang === 'zh') s = (y ? y + '年' : '') + (r || !y ? r + '个月' : '');
    else if (lang === 'ja') s = (y ? y + '年' : '') + (r || !y ? r + 'か月' : '');
    else s = (y ? y + 'y ' : '') + (r || !y ? r + 'mo' : '');
    return s.trim();
  }

  function fmtMonth(m) {
    if (lang === 'en') return m + (m === 1 ? ' month' : ' months');
    return m + T.monthUnit;
  }

  function axisMonths(m) {
    if (m === 0) return '0';
    if (m % 12 === 0) {
      var y = m / 12;
      if (lang === 'ko') return y + '년';
      if (lang === 'zh') return y + '年';
      if (lang === 'ja') return y + '年';
      return y + 'y';
    }
    if (lang === 'en') return m + 'mo';
    return m + T.monthUnit;
  }

  /* ---------- loan math ---------- */

  function computeBase(P, annualRate, N, grace, method) {
    var i = annualRate / 100 / 12;
    var g = Math.min(Math.max(0, Math.round(grace)), Math.max(0, N - 1));
    var n = N - g;
    var rows = [];
    var bal = P;
    var totalInterest = 0, totalPaid = 0;
    var monthly = 0;
    if (method === 'annuity' && n > 0) {
      monthly = i === 0 ? P / n : P * i / (1 - Math.pow(1 + i, -n));
    }
    var pAmt = n > 0 ? P / n : 0;
    for (var m = 1; m <= N; m++) {
      var interest = bal * i;
      var principal, payment;
      if (method === 'annuity') {
        if (m <= g) { principal = 0; payment = interest; }
        else if (m === N) { principal = bal; payment = principal + interest; }
        else {
          principal = monthly - interest;
          if (principal > bal) principal = bal;
          if (principal < 0) principal = 0;
          payment = principal + interest;
        }
      } else if (method === 'equal') {
        if (m <= g) { principal = 0; payment = interest; }
        else if (m === N) { principal = bal; payment = principal + interest; }
        else { principal = Math.min(pAmt, bal); payment = principal + interest; }
      } else {
        if (m === N) { principal = bal; payment = principal + interest; }
        else { principal = 0; payment = interest; }
      }
      bal = bal - principal;
      if (bal < 0.005) bal = 0;
      totalInterest += interest;
      totalPaid += payment;
      rows.push({ month: m, payment: payment, principal: principal, interest: interest, balance: bal, prepay: 0, fee: 0 });
    }
    return {
      rows: rows,
      totalInterest: totalInterest,
      totalPaid: totalPaid,
      firstPayment: rows.length ? rows[0].payment : 0,
      avgPayment: N > 0 ? totalPaid / N : 0,
      monthlyPayment: monthly,
      pAmt: pAmt,
      graceInterest: g > 0 ? P * i : 0,
      firstAfterGrace: rows.length ? rows[Math.min(g, N - 1)].payment : 0,
      grace: g,
      N: N,
      method: method
    };
  }

  function amortAnnuity(balStart, i, M, k) {
    var out = [];
    var bal = balStart;
    for (var j = 1; j <= k; j++) {
      var interest = bal * i;
      var principal, payment;
      if (j === k) {
        principal = bal;
        payment = principal + interest;
      } else {
        principal = M - interest;
        if (principal > bal) principal = bal;
        if (principal <= 0) principal = 0;
        payment = principal + interest;
      }
      bal -= principal;
      if (bal < 0.005) bal = 0;
      out.push({ month: 0, payment: payment, principal: principal, interest: interest, balance: bal, prepay: 0, fee: 0 });
      if (bal <= 0) break;
    }
    return out;
  }

  function applyPrepay(base, P, annualRate, grace, method, pMonth, pAmount, feeRate) {
    var i = annualRate / 100 / 12;
    var N = base.N, g = base.grace;
    var t = Math.min(Math.max(1, Math.round(pMonth)), N);
    var balAfterT = base.rows[t - 1].balance;
    var applied = Math.min(Math.max(0, pAmount), balAfterT);
    var fee = applied * Math.max(0, feeRate) / 100;

    var through = base.rows.slice(0, t).map(function (r) {
      return { month: r.month, payment: r.payment, principal: r.principal, interest: r.interest, balance: r.balance, prepay: 0, fee: 0 };
    });
    var interestBefore = 0;
    through.forEach(function (r) { interestBefore += r.interest; });

    var newBal = balAfterT - applied;
    if (newBal < 0.005) newBal = 0;

    if (applied > 0) {
      var tr = through[t - 1];
      tr.principal += applied;
      tr.payment += applied + fee;
      tr.prepay = applied;
      tr.fee = fee;
      tr.balance = newBal;
    }

    var tail = [];
    if (newBal > 0) {
      if (method === 'annuity') {
        var M = base.monthlyPayment;
        var graceLeft = Math.max(0, g - t);
        var bal = newBal;
        for (var k = 0; k < graceLeft; k++) {
          var it = bal * i;
          tail.push({ month: 0, payment: it, principal: 0, interest: it, balance: bal, prepay: 0, fee: 0 });
        }
        var kmax = Math.max(1, N - t - graceLeft);
        var kk;
        if (i === 0) {
          kk = M > 0 ? Math.ceil(bal / M) : kmax;
        } else {
          var ratio = 1 - (i * bal) / M;
          if (ratio <= 0 || !isFinite(ratio)) kk = kmax;
          else kk = Math.ceil(-Math.log(ratio) / Math.log(1 + i));
        }
        kk = Math.max(1, Math.min(kk, kmax));
        tail = tail.concat(amortAnnuity(bal, i, M, kk));
      } else if (method === 'equal') {
        var pAmt = base.pAmt;
        var graceLeft2 = Math.max(0, g - t);
        var bal2 = newBal;
        for (var k2 = 0; k2 < graceLeft2; k2++) {
          var it2 = bal2 * i;
          tail.push({ month: 0, payment: it2, principal: 0, interest: it2, balance: bal2, prepay: 0, fee: 0 });
        }
        var kmax2 = Math.max(1, N - t - graceLeft2);
        var cnt = pAmt > 0 ? Math.min(Math.ceil(bal2 / pAmt - 1e-9), kmax2) : kmax2;
        cnt = Math.max(1, cnt);
        for (var j = 1; j <= cnt; j++) {
          var it3 = bal2 * i;
          var pr3 = j === cnt ? bal2 : Math.min(pAmt, bal2);
          bal2 -= pr3;
          if (bal2 < 0.005) bal2 = 0;
          tail.push({ month: 0, payment: pr3 + it3, principal: pr3, interest: it3, balance: bal2, prepay: 0, fee: 0 });
          if (bal2 <= 0) break;
        }
      } else {
        var bal3 = newBal;
        var left = Math.max(0, N - t);
        for (var j2 = 1; j2 <= left; j2++) {
          var it4 = bal3 * i;
          var pr4 = j2 === left ? bal3 : 0;
          bal3 -= pr4;
          if (bal3 < 0.005) bal3 = 0;
          tail.push({ month: 0, payment: pr4 + it4, principal: pr4, interest: it4, balance: bal3, prepay: 0, fee: 0 });
        }
      }
    }

    var rows = through.concat(tail);
    for (var q = 0; q < rows.length; q++) rows[q].month = q + 1;
    var totalInterest = 0, totalPaid = 0;
    rows.forEach(function (r) { totalInterest += r.interest; totalPaid += r.payment; });

    var newTotalMonths = rows.length;
    var interestSaved = base.totalInterest - totalInterest;
    return {
      active: true,
      month: t,
      requested: pAmount,
      applied: applied,
      fee: fee,
      rows: rows,
      totalInterest: totalInterest,
      totalPaid: totalPaid,
      monthsShortened: N - newTotalMonths,
      newTotalMonths: newTotalMonths,
      interestSaved: interestSaved,
      netSaved: interestSaved - fee,
      capped: applied < pAmount - 0.5,
      zero: applied <= 0.005
    };
  }

  /* ---------- state ---------- */

  var DEFAULTS = null;
  var state = {
    principal: 100000000,
    rate: 4,
    termUnit: 'years',
    termValue: 30,
    months: 360,
    grace: 0,
    method: 'annuity',
    prepayEnabled: false,
    prepayMonth: 12,
    prepayAmount: 10000000,
    prepayFee: 0.7,
    schedView: 'year'
  };

  var calcCache = null;

  function clampState() {
    var N = state.termUnit === 'years' ? Math.round(state.termValue * 12) : Math.round(state.termValue);
    if (!isFinite(N) || N < 1) N = 1;
    N = Math.min(600, N);
    state.months = N;
    if (!isFinite(state.principal) || state.principal < 0) state.principal = 0;
    if (!isFinite(state.rate) || state.rate < 0) state.rate = 0;
    if (state.rate > 100) state.rate = 100;
    if (!isFinite(state.grace) || state.grace < 0) state.grace = 0;
    state.grace = Math.min(Math.round(state.grace), Math.max(0, N - 1));
    if (!isFinite(state.prepayMonth) || state.prepayMonth < 1) state.prepayMonth = 1;
    state.prepayMonth = Math.min(Math.round(state.prepayMonth), N);
    if (!isFinite(state.prepayAmount) || state.prepayAmount < 0) state.prepayAmount = 0;
    if (!isFinite(state.prepayFee) || state.prepayFee < 0) state.prepayFee = 0;
    if (state.prepayFee > 20) state.prepayFee = 20;
    if (state.termUnit !== 'months') state.termUnit = 'years';
    if (['annuity', 'equal', 'bullet'].indexOf(state.method) < 0) state.method = 'annuity';
  }

  function readInputs() {
    var pEl = document.getElementById('in-principal');
    var rEl = document.getElementById('in-rate');
    var tEl = document.getElementById('in-term');
    var gEl = document.getElementById('in-grace');
    var unitEl = document.querySelector('input[name="term-unit"]:checked');
    state.principal = pEl ? parseFloat(pEl.value) : state.principal;
    if (isNaN(state.principal)) state.principal = 0;
    state.rate = rEl ? parseFloat(rEl.value) : state.rate;
    if (isNaN(state.rate)) state.rate = 0;
    state.termValue = tEl ? parseFloat(tEl.value) : state.termValue;
    if (isNaN(state.termValue)) state.termValue = 1;
    state.termUnit = unitEl ? unitEl.value : state.termUnit;
    state.grace = gEl ? parseFloat(gEl.value) : state.grace;
    if (isNaN(state.grace)) state.grace = 0;
    state.prepayEnabled = !!(document.getElementById('opt-prepay') && document.getElementById('opt-prepay').checked);
    var pm = document.getElementById('in-prepay-month');
    var pa = document.getElementById('in-prepay-amount');
    var pf = document.getElementById('in-prepay-fee');
    if (pm) { state.prepayMonth = parseFloat(pm.value); if (isNaN(state.prepayMonth)) state.prepayMonth = 1; }
    if (pa) { state.prepayAmount = parseFloat(pa.value); if (isNaN(state.prepayAmount)) state.prepayAmount = 0; }
    if (pf) { state.prepayFee = parseFloat(pf.value); if (isNaN(state.prepayFee)) state.prepayFee = 0; }
    clampState();
  }

  function val(id, v) {
    var el = document.getElementById(id);
    if (el) el.value = v;
  }

  function syncInputs() {
    clampState();
    val('in-principal', state.principal);
    val('in-rate', trimNum(state.rate));
    var tEl = document.getElementById('in-term');
    if (tEl) {
      tEl.max = state.termUnit === 'years' ? 50 : 600;
      tEl.value = state.termValue;
    }
    var units = document.querySelectorAll('input[name="term-unit"]');
    for (var u = 0; u < units.length; u++) units[u].checked = units[u].value === state.termUnit;
    val('in-grace', state.grace);
    val('in-prepay-month', state.prepayMonth);
    val('in-prepay-amount', state.prepayAmount);
    val('in-prepay-fee', trimNum(state.prepayFee));
    var ppChk = document.getElementById('opt-prepay');
    if (ppChk) ppChk.checked = state.prepayEnabled;
    syncDerived();
  }

  function syncDerived() {
    var pr = document.getElementById('in-principal-range');
    if (pr) pr.value = Math.min(state.principal, parseFloat(pr.max));
    var rr = document.getElementById('in-rate-range');
    if (rr) rr.value = Math.min(state.rate, parseFloat(rr.max));

    var tabs = document.querySelectorAll('.tab[data-years]');
    for (var ti = 0; ti < tabs.length; ti++) {
      var y = parseFloat(tabs[ti].getAttribute('data-years'));
      var active = state.termUnit === 'years' && Math.round(state.termValue) === y;
      tabs[ti].classList.toggle('is-active', active);
      tabs[ti].setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    var gr = document.getElementById('in-grace-range');
    if (gr) {
      gr.max = Math.max(0, Math.min(120, state.months - 1));
      gr.value = Math.min(state.grace, parseFloat(gr.max));
    }
    var go = document.getElementById('out-grace');
    if (go) go.textContent = fmtMonth(state.grace);

    var chipsP = document.querySelectorAll('.chip[data-principal]');
    for (var cp = 0; cp < chipsP.length; cp++) {
      chipsP[cp].classList.toggle('is-active', parseFloat(chipsP[cp].getAttribute('data-principal')) === state.principal);
    }
    var chipsR = document.querySelectorAll('.chip[data-rate]');
    for (var cr = 0; cr < chipsR.length; cr++) {
      chipsR[cr].classList.toggle('is-active', parseFloat(chipsR[cr].getAttribute('data-rate')) === state.rate);
    }
    var chipsG = document.querySelectorAll('.chip[data-grace]');
    for (var cg = 0; cg < chipsG.length; cg++) {
      chipsG[cg].classList.toggle('is-active', parseFloat(chipsG[cg].getAttribute('data-grace')) === state.grace);
    }

    var ppFields = document.getElementById('prepay-fields');
    if (ppFields) ppFields.classList.toggle('is-disabled', !state.prepayEnabled);
    var ppInputs = document.querySelectorAll('#prepay-fields input');
    for (var pi = 0; pi < ppInputs.length; pi++) ppInputs[pi].disabled = !state.prepayEnabled;
    var pmEl = document.getElementById('in-prepay-month');
    if (pmEl) pmEl.max = state.months;

    var meth = document.querySelectorAll('input[name="sched-method"]');
    for (var mi = 0; mi < meth.length; mi++) meth[mi].checked = meth[mi].value === state.method;
    var views = document.querySelectorAll('input[name="sched-view"]');
    for (var vi = 0; vi < views.length; vi++) views[vi].checked = views[vi].value === state.schedView;

    var help = document.getElementById('out-principal-help');
    if (help) {
      var s = '= ' + fmtExact(state.principal);
      if (CUR !== 'USD' && DISPLAY === 'compact') s += ' (' + fmtCompact(state.principal) + ')';
      help.textContent = s;
    }
    var unitBtn = document.getElementById('btn-unit');
    if (unitBtn) unitBtn.textContent = DISPLAY === 'compact' ? T.unitToExact : T.unitToCompact;
  }

  function computeAll() {
    var P = state.principal, r = state.rate, N = state.months, g = state.grace;
    var base = {
      annuity: computeBase(P, r, N, g, 'annuity'),
      equal: computeBase(P, r, N, g, 'equal'),
      bullet: computeBase(P, r, N, g, 'bullet')
    };
    var minInterest = Math.min(base.annuity.totalInterest, base.equal.totalInterest, base.bullet.totalInterest);
    var prepay = null;
    if (state.prepayEnabled && state.prepayAmount > 0) {
      prepay = {};
      ['annuity', 'equal', 'bullet'].forEach(function (m) {
        prepay[m] = applyPrepay(base[m], P, r, g, m, state.prepayMonth, state.prepayAmount, state.prepayFee);
      });
    }
    return { base: base, minInterest: minInterest, prepay: prepay };
  }

  /* ---------- rendering ---------- */

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function statCell(label, v, isText) {
    var body = isText ? '<div class="js-main">' + esc(v) + '</div>' : moneyHTML(v);
    return '<div class="stat"><dt>' + esc(label) + '</dt><dd>' + body + '</dd></div>';
  }

  function renderSummary(calc) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var m = state.method;
    var b = calc.base[m];
    var diff = b.totalInterest - calc.minInterest;
    var bestBadge = diff <= 0.5 ? '<span class="badge badge-best">' + T.lowest + '</span>' : '';
    var html = '';
    html += '<div class="result-head"><span class="result-title">' + T.selected + '</span><span class="badges"><span class="badge">' + T.method[m] + '</span>' + bestBadge + '</span></div>';
    html += '<div class="result-total">' + moneyHTML(b.totalPaid) + '</div>';
    html += '<p class="result-caption">' + T.total + '</p>';
    html += '<dl class="stat-grid">';
    html += statCell(T.interest, b.totalInterest);
    html += statCell(T.first, b.firstPayment);
    html += statCell(T.avg, b.avgPayment);
    if (diff <= 0.5) html += statCell(T.vsLowest, T.lowest, true);
    else html += statCell(T.vsLowest, '+' + disp(diff), true);
    html += '</dl>';
    body.innerHTML = html;

    var ppBox = document.getElementById('prepay-result');
    if (!ppBox) return;
    var pp = calc.prepay ? calc.prepay[m] : null;
    if (!pp) { ppBox.innerHTML = ''; ppBox.hidden = true; return; }
    ppBox.hidden = false;
    var ph = '<div class="prepay-box">';
    ph += '<div class="prepay-head"><strong>' + T.prepayTitle + '</strong><span class="badge">' + T.method[m] + ' · ' + fmtMonth(pp.month) + '</span></div>';
    if (pp.zero) {
      ph += '<p class="pp-note">' + T.zeroNote + '</p>';
    } else {
      if (pp.capped) ph += '<p class="pp-note">' + esc(T.appliedNote.replace('{amt}', fmtCompact(pp.applied))) + '</p>';
      ph += '<dl class="pp-grid">';
      ph += '<div class="pp-stat"><dt>' + T.savedInterest + '</dt><dd class="profit-txt">' + moneyHTML(pp.interestSaved) + '</dd></div>';
      ph += '<div class="pp-stat"><dt>' + T.prepayFee + '</dt><dd>' + moneyHTML(pp.fee) + '</dd></div>';
      ph += '<div class="pp-stat"><dt>' + T.netSaved + '</dt><dd class="' + (pp.netSaved >= 0 ? 'profit-txt' : 'danger-txt') + '">' + moneyHTML(pp.netSaved) + '</dd></div>';
      ph += '<div class="pp-stat"><dt>' + T.shortened + '</dt><dd class="js-main">' + esc(dur(pp.monthsShortened)) + '</dd></div>';
      ph += '</dl>';
      ph += '<p class="pp-meta">' + T.newInterest + ': <b>' + disp(pp.totalInterest) + '</b> · ' + T.payoffMonth + ': <b>' + fmtMonth(pp.newTotalMonths) + '</b></p>';
      if (m === 'bullet') ph += '<p class="pp-note">' + T.bulletNote + '</p>';
    }
    ph += '</div>';
    ppBox.innerHTML = ph;
  }

  function renderCards(calc) {
    var wrap = document.getElementById('method-cards');
    if (!wrap) return;
    var order = ['annuity', 'equal', 'bullet'];
    var html = '';
    order.forEach(function (k) {
      var b = calc.base[k];
      var diff = b.totalInterest - calc.minInterest;
      var isBest = diff <= 0.5;
      var active = k === state.method;
      html += '<button type="button" class="compare-card mc-card' + (active ? ' is-active' : '') + '" data-method-card="' + k + '" aria-pressed="' + (active ? 'true' : 'false') + '">';
      html += '<div class="mc-head"><span class="compare-years">' + esc(T.method[k]) + '</span>' + (isBest ? '<span class="badge badge-best">' + T.lowest + '</span>' : '') + '</div>';
      html += '<p class="mc-tag">' + esc(T.tag[k]) + '</p>';
      html += '<div class="mc-total">' + moneyHTML(b.totalPaid) + '</div>';
      html += '<p class="mc-total-label">' + T.total + '</p>';
      html += '<div class="compare-rows">';
      html += '<div class="compare-row"><span class="ck">' + T.interest + '</span><span class="cv" title="' + fmtExact(b.totalInterest) + '">' + esc(disp(b.totalInterest)) + '</span></div>';
      html += '<div class="compare-row"><span class="ck">' + T.first + '</span><span class="cv" title="' + fmtExact(b.firstPayment) + '">' + esc(disp(b.firstPayment)) + '</span></div>';
      html += '<div class="compare-row"><span class="ck">' + T.avg + '</span><span class="cv" title="' + fmtExact(b.avgPayment) + '">' + esc(disp(b.avgPayment)) + '</span></div>';
      html += '<div class="compare-row"><span class="ck">' + T.vsLowest + '</span><span class="cv' + (isBest ? ' profit-txt' : '') + '">' + (isBest ? T.lowest : '+' + esc(disp(diff))) + '</span></div>';
      html += '</div>';
      html += '</button>';
    });
    wrap.innerHTML = html;
  }

  function renderCompareTable(calc) {
    var wrap = document.getElementById('cmp-table');
    if (!wrap) return;
    var order = ['annuity', 'equal', 'bullet'];
    var rowsDef = [
      { label: T.first, fn: function (b) { return esc(disp(b.firstPayment)); } },
      { label: T.avg, fn: function (b) { return esc(disp(b.avgPayment)); } }
    ];
    if (state.grace > 0) {
      rowsDef.push({ label: T.graceRow, fn: function (b) { return esc(disp(b.graceInterest)); } });
      rowsDef.push({ label: T.firstAfterGrace, fn: function (b) { return esc(disp(b.firstAfterGrace)); } });
    }
    rowsDef.push({ label: T.interest, fn: function (b) { return esc(disp(b.totalInterest)); } });
    rowsDef.push({ label: T.total, fn: function (b) { return esc(disp(b.totalPaid)); } });

    var html = '<div class="table-wrap"><table class="data-table"><thead><tr><th>' + T.item + '</th>';
    order.forEach(function (k) {
      html += '<th class="num' + (k === state.method ? ' is-current' : '') + '">' + esc(T.method[k]) + '</th>';
    });
    html += '</tr></thead><tbody>';
    rowsDef.forEach(function (rd) {
      html += '<tr><th>' + esc(rd.label) + '</th>';
      order.forEach(function (k) {
        html += '<td class="num' + (k === state.method ? ' is-current' : '') + '">' + rd.fn(calc.base[k]) + '</td>';
      });
      html += '</tr>';
    });
    html += '<tr><th>' + T.vsLowest + '</th>';
    order.forEach(function (k) {
      var diff = calc.base[k].totalInterest - calc.minInterest;
      html += '<td class="num' + (k === state.method ? ' is-current' : '') + '">' + (diff <= 0.5 ? '<b class="profit-txt">' + T.lowest + '</b>' : '+' + esc(disp(diff))) + '</td>';
    });
    html += '</tr></tbody></table></div>';
    if (calc.prepay) html += '<p class="field-help">' + esc(T.baseNote) + '</p>';
    wrap.innerHTML = html;
  }

  function renderDetailTable(calc) {
    var wrap = document.getElementById('detail-table');
    if (!wrap) return;
    var m = state.method;
    var b = calc.base[m];
    var pp = calc.prepay ? calc.prepay[m] : null;
    var diff = b.totalInterest - calc.minInterest;
    var rows = '';
    function tr(label, valueHTML) {
      rows += '<tr><th>' + esc(label) + '</th><td>' + valueHTML + '</td></tr>';
    }
    tr(T.sum.method, '<b>' + esc(T.method[m]) + '</b>');
    tr(T.first, esc(disp(b.firstPayment)) + ' <small class="exact-inline">' + fmtExact(b.firstPayment) + '</small>');
    tr(T.avg, esc(disp(b.avgPayment)) + ' <small class="exact-inline">' + fmtExact(b.avgPayment) + '</small>');
    if (state.grace > 0) {
      tr(T.graceRow, esc(disp(b.graceInterest)));
      tr(T.firstAfterGrace, esc(disp(b.firstAfterGrace)));
    }
    tr(T.interest, esc(disp(b.totalInterest)) + ' <small class="exact-inline">' + fmtExact(b.totalInterest) + '</small>');
    tr(T.total, esc(disp(b.totalPaid)) + ' <small class="exact-inline">' + fmtExact(b.totalPaid) + '</small>');
    tr(T.vsLowest, diff <= 0.5 ? '<b class="profit-txt">' + T.lowest + '</b>' : '+' + esc(disp(diff)));
    if (pp && !pp.zero) {
      tr(T.newInterest, esc(disp(pp.totalInterest)) + ' <small class="exact-inline">' + fmtExact(pp.totalInterest) + '</small>');
      tr(T.savedInterest, '<b class="profit-txt">' + esc(disp(pp.interestSaved)) + '</b>');
      tr(T.prepayFee, esc(disp(pp.fee)));
      tr(T.netSaved, '<b class="' + (pp.netSaved >= 0 ? 'profit-txt' : 'danger-txt') + '">' + esc(disp(pp.netSaved)) + '</b>');
      tr(T.shortened, '<b>' + esc(dur(pp.monthsShortened)) + '</b>');
      tr(T.payoffMonth, fmtMonth(pp.newTotalMonths));
    }
    wrap.innerHTML = '<div class="table-wrap"><table class="data-table two-col"><tbody>' + rows + '</tbody></table></div>';
  }

  function renderBarChart(calc) {
    var wrap = document.getElementById('bar-chart');
    if (!wrap) return;
    var order = ['annuity', 'equal', 'bullet'];
    var maxTotal = 0;
    order.forEach(function (k) { if (calc.base[k].totalPaid > maxTotal) maxTotal = calc.base[k].totalPaid; });
    var P = state.principal;
    var html = '';
    order.forEach(function (k) {
      var b = calc.base[k];
      var wP = maxTotal > 0 ? (P / maxTotal) * 100 : 0;
      var wI = maxTotal > 0 ? (b.totalInterest / maxTotal) * 100 : 0;
      html += '<div class="bar-row' + (k === state.method ? ' is-active' : '') + '">';
      html += '<div class="bar-label"><span class="bar-name">' + esc(T.method[k]) + '</span><span class="bar-val">' + esc(disp(b.totalPaid)) + '</span></div>';
      html += '<div class="bar-track" role="img" aria-label="' + esc(T.method[k] + ' ' + T.total + ' ' + fmtExact(b.totalPaid)) + '">';
      html += '<span class="hbar hbar-principal" style="width:' + wP.toFixed(2) + '%"></span>';
      html += '<span class="hbar hbar-interest" style="width:' + wI.toFixed(2) + '%"></span>';
      html += '</div>';
      html += '<div class="bar-sub">' + T.chartPrincipal + ' ' + esc(disp(P)) + ' · ' + T.chartInterest + ' ' + esc(disp(b.totalInterest)) + '</div>';
      html += '</div>';
    });
    wrap.innerHTML = html;
  }

  function renderLineChart(calc) {
    var svg = document.getElementById('line-chart');
    if (!svg) return;
    var N = state.months;
    var P = state.principal;
    var W = 640, H = 300, L = 58, R = 14, TP = 16, B = 34;
    var plotW = W - L - R, plotH = H - TP - B;
    var maxY = P > 0 ? P : 1;
    function x(mo) { return L + (mo / N) * plotW; }
    function y(v) { return TP + plotH - (Math.max(0, Math.min(maxY, v)) / maxY) * plotH; }
    var parts = [];
    var t, val, yy;
    for (t = 0; t <= 4; t++) {
      val = maxY * t / 4;
      yy = y(val);
      parts.push('<line class="line-grid" x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '"/>');
      parts.push('<text class="line-ylabel" x="' + (L - 8) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + esc(fmtAxis(val)) + '</text>');
    }
    var ticks = [0, 0.25, 0.5, 0.75, 1];
    for (t = 0; t < ticks.length; t++) {
      var mo = Math.round(N * ticks[t]);
      var anchor = t === 0 ? 'start' : (t === ticks.length - 1 ? 'end' : 'middle');
      parts.push('<text class="line-xlabel" x="' + x(mo).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="' + anchor + '">' + esc(axisMonths(mo)) + '</text>');
    }
    function pathFor(rows) {
      var d = 'M' + x(0).toFixed(1) + ' ' + y(P).toFixed(1);
      for (var q = 0; q < rows.length; q++) {
        d += ' L' + x(rows[q].month).toFixed(1) + ' ' + y(rows[q].balance).toFixed(1);
      }
      return d;
    }
    ['annuity', 'equal', 'bullet'].forEach(function (k) {
      parts.push('<path class="line-path ln-' + k + '" d="' + pathFor(calc.base[k].rows) + '"/>');
    });
    var pp = calc.prepay ? calc.prepay[state.method] : null;
    if (pp && pp.applied > 0.5) {
      parts.push('<path class="line-path ln-prepay" d="' + pathFor(pp.rows) + '"/>');
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('aria-label', T.chartAria);
    svg.innerHTML = parts.join('');
    var lp = document.getElementById('legend-prepay');
    if (lp) lp.hidden = !(pp && pp.applied > 0.5);
  }

  function yearRows(rows) {
    var out = [];
    for (var idx = 0; idx < rows.length; idx += 12) {
      var chunk = rows.slice(idx, idx + 12);
      var pay = 0, pr = 0, it = 0;
      for (var c = 0; c < chunk.length; c++) {
        pay += chunk[c].payment;
        pr += chunk[c].principal;
        it += chunk[c].interest;
      }
      out.push({
        year: out.length + 1,
        from: chunk[0].month,
        to: chunk[chunk.length - 1].month,
        payment: pay,
        principal: pr,
        interest: it,
        balance: chunk[chunk.length - 1].balance
      });
    }
    return out;
  }

  function renderSchedule(calc) {
    var wrap = document.getElementById('schedule-table');
    if (!wrap) return;
    var m = state.method;
    var pp = calc.prepay ? calc.prepay[m] : null;
    var rows = pp ? pp.rows : calc.base[m].rows;
    var meta = document.getElementById('schedule-meta');
    if (meta) {
      var txt;
      if (pp && !pp.zero) {
        txt = T.schedMetaPrepay
          .replace('{n}', rows.length)
          .replace('{saved}', disp(pp.interestSaved))
          .replace('{shortened}', dur(pp.monthsShortened));
      } else {
        txt = T.schedMeta
          .replace('{n}', rows.length)
          .replace('{first}', disp(calc.base[m].firstPayment))
          .replace('{interest}', disp(calc.base[m].totalInterest));
      }
      meta.textContent = txt;
    }
    var html = '';
    if (state.schedView === 'year') {
      var ys = yearRows(rows);
      html += '<div class="table-wrap sched-scroll"><table class="data-table"><thead><tr>';
      html += '<th>' + T.rowYear + '</th><th class="num">' + T.rowPayment + '</th><th class="num">' + T.rowPrincipal + '</th><th class="num">' + T.rowInterest + '</th><th class="num">' + T.rowYearEnd + '</th>';
      html += '</tr></thead><tbody>';
      ys.forEach(function (y) {
        html += '<tr><th>' + y.year + '</th>';
        html += '<td class="num">' + fmtExact(y.payment) + '</td>';
        html += '<td class="num">' + fmtExact(y.principal) + '</td>';
        html += '<td class="num">' + fmtExact(y.interest) + '</td>';
        html += '<td class="num">' + fmtExact(y.balance) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<div class="table-wrap sched-scroll"><table class="data-table"><thead><tr>';
      html += '<th>' + T.rowMonth + '</th><th class="num">' + T.rowPayment + '</th><th class="num">' + T.rowPrincipal + '</th><th class="num">' + T.rowInterest + '</th><th class="num">' + T.rowBalance + '</th>';
      html += '</tr></thead><tbody>';
      rows.forEach(function (r) {
        var cls = r.prepay > 0.5 ? ' class="is-prepay-row"' : '';
        html += '<tr' + cls + '><th>' + r.month;
        if (r.prepay > 0.5) html += ' <span class="badge badge-prepay">' + T.prepayTag + '</span>';
        html += '</th>';
        html += '<td class="num">' + fmtExact(r.payment) + '</td>';
        html += '<td class="num">' + fmtExact(r.principal) + '</td>';
        html += '<td class="num">' + fmtExact(r.interest) + '</td>';
        html += '<td class="num">' + fmtExact(r.balance) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    wrap.innerHTML = html;
  }

  var urlTimer = null;
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        principal: state.principal,
        rate: state.rate,
        termUnit: state.termUnit,
        termValue: state.termValue,
        grace: state.grace,
        method: state.method,
        prepayEnabled: state.prepayEnabled,
        prepayMonth: state.prepayMonth,
        prepayAmount: state.prepayAmount,
        prepayFee: state.prepayFee,
        schedView: state.schedView
      }));
    } catch (e) {}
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

  function render() {
    calcCache = computeAll();
    renderSummary(calcCache);
    renderCards(calcCache);
    renderCompareTable(calcCache);
    renderDetailTable(calcCache);
    renderBarChart(calcCache);
    renderLineChart(calcCache);
    renderSchedule(calcCache);
    saveState();
    updateUrl();
  }

  function recalcFromInputs() {
    readInputs();
    syncInputs();
    render();
  }

  /* ---------- URL params & storage ---------- */

  function stateToParams() {
    var p = [];
    p.push('p=' + Math.round(state.principal));
    p.push('r=' + trimNum(state.rate));
    p.push('m=' + state.months);
    p.push('t=' + state.method);
    if (state.grace > 0) p.push('g=' + state.grace);
    if (state.prepayEnabled) {
      p.push('pa=' + Math.round(state.prepayAmount));
      p.push('pm=' + state.prepayMonth);
      p.push('pf=' + trimNum(state.prepayFee));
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
    if (q.has('p')) { var pv = parseFloat(q.get('p')); if (!isNaN(pv)) { state.principal = pv; touched = true; } }
    if (q.has('r')) { var rv = parseFloat(q.get('r')); if (!isNaN(rv)) { state.rate = rv; touched = true; } }
    if (q.has('m')) {
      var mm = Math.round(parseFloat(q.get('m')));
      if (!isNaN(mm)) {
        if (mm >= 12 && mm % 12 === 0) { state.termUnit = 'years'; state.termValue = mm / 12; }
        else { state.termUnit = 'months'; state.termValue = Math.max(1, mm); }
        touched = true;
      }
    }
    if (q.has('t')) {
      var tv = (q.get('t') || '').toLowerCase();
      if (['annuity', 'equal', 'bullet'].indexOf(tv) >= 0) { state.method = tv; touched = true; }
    }
    if (q.has('g')) { var gv = parseFloat(q.get('g')); if (!isNaN(gv)) { state.grace = gv; touched = true; } }
    if (q.has('pa')) { var pav = parseFloat(q.get('pa')); if (!isNaN(pav)) { state.prepayAmount = pav; state.prepayEnabled = pav > 0; touched = true; } }
    if (q.has('pm')) { var pmv = parseFloat(q.get('pm')); if (!isNaN(pmv)) { state.prepayMonth = pmv; touched = true; } }
    if (q.has('pf')) { var pfv = parseFloat(q.get('pf')); if (!isNaN(pfv)) { state.prepayFee = pfv; touched = true; } }
    return touched;
  }

  function loadStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return false;
      ['principal', 'rate', 'termValue', 'grace', 'prepayMonth', 'prepayAmount', 'prepayFee'].forEach(function (k) {
        if (typeof o[k] === 'number' && isFinite(o[k])) state[k] = o[k];
      });
      if (o.termUnit === 'years' || o.termUnit === 'months') state.termUnit = o.termUnit;
      if (['annuity', 'equal', 'bullet'].indexOf(o.method) >= 0) state.method = o.method;
      if (o.schedView === 'year' || o.schedView === 'month') state.schedView = o.schedView;
      state.prepayEnabled = !!o.prepayEnabled;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- actions ---------- */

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
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      toast(ok ? okMsg : T.copyFail);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  function buildSummaryText() {
    var calc = computeAll();
    var b = calc.base[state.method];
    var pp = calc.prepay ? calc.prepay[state.method] : null;
    var lines = [];
    lines.push('[' + T.sum.title + '] ' + T.method[state.method]);
    lines.push(T.sum.principal + ': ' + fmtExact(state.principal));
    lines.push(T.sum.rate + ': ' + trimNum(state.rate) + '% · ' + T.sum.term + ' ' + dur(state.months) + (state.grace > 0 ? ' · ' + T.sum.grace + ' ' + fmtMonth(state.grace) : ''));
    lines.push(T.interest + ': ' + fmtExact(b.totalInterest));
    lines.push(T.total + ': ' + fmtExact(b.totalPaid));
    lines.push(T.first + ': ' + fmtExact(b.firstPayment));
    lines.push(T.avg + ': ' + fmtExact(b.avgPayment));
    if (pp && !pp.zero) {
      lines.push(T.sum.prepay + ': ' + fmtMonth(pp.month) + ' · ' + fmtExact(pp.applied) + ' (' + trimNum(state.prepayFee) + '%)');
      lines.push('  ' + T.savedInterest + ': ' + fmtExact(pp.interestSaved) + ' / ' + T.prepayFee + ': ' + fmtExact(pp.fee) + ' / ' + T.netSaved + ': ' + fmtExact(pp.netSaved) + ' / ' + T.shortened + ': ' + dur(pp.monthsShortened));
      lines.push('  ' + T.newInterest + ': ' + fmtExact(pp.totalInterest) + ' / ' + T.payoffMonth + ': ' + fmtMonth(pp.newTotalMonths));
    }
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function downloadCsv() {
    var calc = computeAll();
    var pp = calc.prepay ? calc.prepay[state.method] : null;
    var rows = pp ? pp.rows : calc.base[state.method].rows;
    var lines = [[T.rowMonth, T.rowPayment, T.rowPrincipal, T.rowInterest, T.rowBalance].join(',')];
    rows.forEach(function (r) {
      lines.push([r.month, Math.round(r.payment), Math.round(r.principal), Math.round(r.interest), Math.round(r.balance)].join(','));
    });
    var csv = '\uFEFF' + lines.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = T.csvName + '-' + state.method + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    toast(T.csvDone);
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state.principal = DEFAULTS.principal;
    state.rate = DEFAULTS.rate;
    state.termUnit = DEFAULTS.termUnit;
    state.termValue = DEFAULTS.termValue;
    state.grace = DEFAULTS.grace;
    state.method = DEFAULTS.method;
    state.prepayEnabled = DEFAULTS.prepayEnabled;
    state.prepayMonth = DEFAULTS.prepayMonth;
    state.prepayAmount = DEFAULTS.prepayAmount;
    state.prepayFee = DEFAULTS.prepayFee;
    state.schedView = 'year';
    clampState();
    syncInputs();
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
    var form = document.getElementById('loan-form');
    if (form) {
      form.addEventListener('input', function (e) {
        if (e.target && (e.target.type === 'radio' || e.target.type === 'checkbox')) return;
        readInputs();
        syncDerived();
        render();
      });
      form.addEventListener('change', function (e) {
        if (e.target && (e.target.type === 'radio' || e.target.type === 'checkbox')) {
          readInputs();
          syncDerived();
          render();
        }
      });
      form.addEventListener('submit', function (e) { e.preventDefault(); });
    }

    // term unit radios: preserve duration in months
    var units = document.querySelectorAll('input[name="term-unit"]');
    for (var u = 0; u < units.length; u++) {
      units[u].addEventListener('change', function (e) {
        e.stopPropagation();
        var newUnit = e.target.value;
        var months = state.months;
        if (newUnit === 'years') {
          state.termUnit = 'years';
          state.termValue = Math.max(1, Math.round(months / 12));
        } else {
          state.termUnit = 'months';
          state.termValue = months;
        }
        clampState();
        syncInputs();
        render();
      });
    }

    // principal chips
    document.addEventListener('click', function (e) {
      var chipP = e.target.closest ? e.target.closest('[data-principal]') : null;
      if (chipP) {
        state.principal = parseFloat(chipP.getAttribute('data-principal'));
        syncInputs();
        render();
        return;
      }
      var chipR = e.target.closest ? e.target.closest('[data-rate]') : null;
      if (chipR) {
        state.rate = parseFloat(chipR.getAttribute('data-rate'));
        syncInputs();
        render();
        return;
      }
      var chipG = e.target.closest ? e.target.closest('[data-grace]') : null;
      if (chipG) {
        state.grace = parseFloat(chipG.getAttribute('data-grace'));
        clampState();
        syncInputs();
        render();
        return;
      }
      var tab = e.target.closest ? e.target.closest('.tab[data-years]') : null;
      if (tab) {
        state.termUnit = 'years';
        state.termValue = parseFloat(tab.getAttribute('data-years'));
        clampState();
        syncInputs();
        render();
        return;
      }
      var mcard = e.target.closest ? e.target.closest('[data-method-card]') : null;
      if (mcard) {
        state.method = mcard.getAttribute('data-method-card');
        syncInputs();
        render();
        return;
      }
    });

    // sliders
    var pr = document.getElementById('in-principal-range');
    if (pr) pr.addEventListener('input', function () {
      state.principal = parseFloat(pr.value);
      syncInputs();
      render();
    });
    var rr = document.getElementById('in-rate-range');
    if (rr) rr.addEventListener('input', function () {
      state.rate = parseFloat(rr.value);
      syncInputs();
      render();
    });
    var gr = document.getElementById('in-grace-range');
    if (gr) gr.addEventListener('input', function () {
      state.grace = parseFloat(gr.value);
      syncInputs();
      render();
    });

    // schedule method & view
    var meth = document.querySelectorAll('input[name="sched-method"]');
    for (var mi = 0; mi < meth.length; mi++) {
      meth[mi].addEventListener('change', function (e) {
        state.method = e.target.value;
        syncInputs();
        render();
      });
    }
    var views = document.querySelectorAll('input[name="sched-view"]');
    for (var vi = 0; vi < views.length; vi++) {
      views[vi].addEventListener('change', function (e) {
        state.schedView = e.target.value;
        saveState();
        renderSchedule(calcCache || computeAll());
      });
    }

    // blur: normalize number inputs
    var nums = document.querySelectorAll('#loan-form input[type="number"]');
    for (var ni = 0; ni < nums.length; ni++) {
      nums[ni].addEventListener('blur', function () {
        readInputs();
        syncInputs();
        render();
      });
    }

    var bReset = document.getElementById('btn-reset');
    if (bReset) bReset.addEventListener('click', resetAll);
    var bCopy = document.getElementById('btn-copy');
    if (bCopy) bCopy.addEventListener('click', function () { copyText(buildSummaryText(), T.copied); });
    var bLink = document.getElementById('btn-link');
    if (bLink) bLink.addEventListener('click', function () { copyText(shareUrl(), T.linkCopied); });
    var bCsv = document.getElementById('btn-csv');
    if (bCsv) bCsv.addEventListener('click', downloadCsv);
    var bUnit = document.getElementById('btn-unit');
    if (bUnit) bUnit.addEventListener('click', function () {
      DISPLAY = DISPLAY === 'compact' ? 'exact' : 'compact';
      try { localStorage.setItem(DISPLAY_KEY, DISPLAY); } catch (e) {}
      syncInputs();
      render();
    });
    var bTheme = document.getElementById('btn-theme');
    if (bTheme) bTheme.addEventListener('click', toggleThemeBtn);
  }

  /* ---------- init ---------- */

  function captureDefaults() {
    var p = parseFloat(document.getElementById('in-principal').value) || 0;
    var r = parseFloat(document.getElementById('in-rate').value) || 0;
    var t = parseFloat(document.getElementById('in-term').value) || 30;
    var unitEl = document.querySelector('input[name="term-unit"]:checked');
    var g = parseFloat(document.getElementById('in-grace').value) || 0;
    return {
      principal: p,
      rate: r,
      termUnit: unitEl ? unitEl.value : 'years',
      termValue: t,
      grace: g,
      method: 'annuity',
      prepayEnabled: false,
      prepayMonth: parseFloat(document.getElementById('in-prepay-month').value) || 12,
      prepayAmount: parseFloat(document.getElementById('in-prepay-amount').value) || 0,
      prepayFee: parseFloat(document.getElementById('in-prepay-fee').value) || 0.7
    };
  }

  function init() {
    DEFAULTS = captureDefaults();
    // start from defaults
    state.principal = DEFAULTS.principal;
    state.rate = DEFAULTS.rate;
    state.termUnit = DEFAULTS.termUnit;
    state.termValue = DEFAULTS.termValue;
    state.grace = DEFAULTS.grace;
    state.method = DEFAULTS.method;
    state.prepayEnabled = DEFAULTS.prepayEnabled;
    state.prepayMonth = DEFAULTS.prepayMonth;
    state.prepayAmount = DEFAULTS.prepayAmount;
    state.prepayFee = DEFAULTS.prepayFee;
    state.schedView = 'year';

    loadStorage();
    readParams();
    clampState();
    bind();
    syncInputs();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
