/* Stock Average Down & Break-Even Calculator — shared logic (KO / ZH-Hans / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var lang = (htmlEl.lang || 'ko').toLowerCase();
  if (lang.indexOf('zh') === 0) lang = 'zh';
  else if (lang.indexOf('ja') === 0) lang = 'ja';
  else if (lang.indexOf('en') === 0) lang = 'en';
  else lang = 'ko';

  var LANG_CUR = { ko: 'KRW', zh: 'CNY', en: 'USD', ja: 'JPY' }[lang];
  var CURS = ['KRW', 'USD', 'JPY', 'CNY'];
  var CUR_UNIT = { KRW: '원', USD: '$', JPY: '円', CNY: '元' };
  var STORAGE_KEY = 'stock-avg:v1:' + lang;
  var MAX_ROWS = 20;

  var T = {
    ko: {
      rowLabel: '{n}회차',
      delRow: '{n}회차 삭제',
      priceAria: '{n}회차 매수가',
      qtyAria: '{n}회차 수량',
      pricePh: '매수가',
      qtyPh: '수량',
      shareUnit: '주',
      addRow: '+ 매수 추가',
      maxRows: '최대 20개까지 추가할 수 있어요.',
      avgLabel: '최종 평단가',
      avgFeeLabel: '수수료 포함 평단가',
      sharesLabel: '총 보유 수량',
      costLabel: '총 매입금액',
      feeLabel: '매수 수수료',
      investedLabel: '총 투자금',
      bepLabel: '손익분기점 (BEP)',
      valueLabel: '현재가 평가금액',
      pnlLabel: '평가손익',
      retLabel: '수익률',
      gaugeAvg: '평단가 (수수료 전)',
      gaugeBep: '손익분기점 (BEP)',
      gaugeCur: '현재가',
      costSub: '매입금액 {a} + 수수료 {b}',
      noRows: '매수가와 수량을 1개 이상 입력해 주세요.',
      curEmpty: '현재가를 입력하면 평가손익과 수익률을 보여드려요.',
      feeTooHigh: '매도 수수료·세금율은 100% 미만이어야 BEP를 계산할 수 있어요.',
      bepHigh: '현재가가 BEP보다 {pct} 높아요. 지금 팔면 수수료·세금 차감 후 <strong>{net}</strong>이에요.',
      bepLow: '현재가가 BEP보다 {pct} 낮아요. 지금 팔면 수수료·세금 차감 후 <strong>{net}</strong>이에요.',
      needShares: '추가 매수 필요 수량',
      needAmount: '추가 매수 금액',
      afterShares: '매수 후 총 수량',
      afterInvest: '매수 후 총 투자금',
      afterAvg: '매수 후 평단가',
      avgDrop: '평단가 하락폭',
      curRatio: '현재 수량의 {x}배',
      targetFeeNote: '목표 평단가 역산은 수수료·세금을 제외한 평단가 기준이에요.',
      msgNeedAll: '현재 보유 수량·평단가·추가 매수가·목표 평단가를 모두 0보다 크게 입력해 주세요.',
      msgTargetHigh: '목표 평단가가 현재 평단가보다 낮아야 평단가를 내릴 수 있어요. 현재 평단가보다 낮은 목표를 입력해 주세요.',
      msgAlready: '이미 현재 평단가가 목표 평단가예요. 추가 매수가 필요 없어요.',
      msgAddHigh: '추가 매수 가격이 현재 평단가보다 낮아야 평단가가 내려가요. 현재 평단가보다 낮은 추가 매수가를 입력해 주세요.',
      msgBelowAdd: '목표 평단가가 추가 매수 가격보다 높아야 해요. 추가 매수가보다 높고 현재 평단가보다 낮은 값을 입력해 주세요.',
      calcFormula: '추가 수량 = 현재 수량 × (목표 평단가 − 현재 평단가) ÷ (추가 매수가 − 목표 평단가)',
      calcFormulaSub: '{q0} × ({pt} − {p0}) ÷ ({p1} − {pt}) = {x}',
      colRound: '회차',
      priceLabel: '매수가',
      qtyLabel: '수량',
      amountCol: '매입금액',
      weightCol: '비중',
      totalRow: '합계',
      kindCol: '구분',
      rowHeld: '현재 보유',
      rowAdd: '추가 매수',
      rowAfter: '매수 후 합계',
      avgFormula: '평단가 = 총 매입금액 ÷ 총 보유 수량 = {cost} ÷ {shares} = {avg}',
      bepFormula: 'BEP = 총 투자금 ÷ (총 보유 수량 × (1 − 매도 수수료·세금%)) = {inv} ÷ ({shares} × (1 − {sf}%)) = {bep}',
      bepFormulaNoFee: 'BEP = 총 투자금 ÷ 총 보유 수량 = {inv} ÷ {shares} = {bep}',
      copied: '결과를 복사했습니다.',
      linkCopied: '공유 링크를 복사했습니다.',
      copyFail: '복사에 실패했습니다.',
      resetDone: '기본값으로 초기화했습니다.',
      sumTitle: '주식 물타기·평단가 계산기',
      shareTail: '공유 링크'
    },
    zh: {
      rowLabel: '第{n}次',
      delRow: '删除第{n}次',
      priceAria: '第{n}次买入价',
      qtyAria: '第{n}次数量',
      pricePh: '买入价',
      qtyPh: '数量',
      shareUnit: '股',
      addRow: '+ 添加买入',
      maxRows: '最多可添加 20 条。',
      avgLabel: '最终平均成本价',
      avgFeeLabel: '含手续费平均价',
      sharesLabel: '总持股数',
      costLabel: '总买入金额',
      feeLabel: '买入手续费',
      investedLabel: '总投资额',
      bepLabel: '盈亏平衡价 (BEP)',
      valueLabel: '当前市值',
      pnlLabel: '浮动盈亏',
      retLabel: '收益率',
      gaugeAvg: '平均价 (不含手续费)',
      gaugeBep: '盈亏平衡价 (BEP)',
      gaugeCur: '现价',
      costSub: '买入金额 {a} + 手续费 {b}',
      noRows: '请至少输入 1 条买入价和数量。',
      curEmpty: '输入当前价格后显示浮动盈亏和收益率。',
      feeTooHigh: '卖出费率需低于 100% 才能计算 BEP。',
      bepHigh: '现价比 BEP 高 {pct}。现在卖出、扣除手续费和税费后约为 <strong>{net}</strong>。',
      bepLow: '现价比 BEP 低 {pct}。现在卖出、扣除手续费和税费后约为 <strong>{net}</strong>。',
      needShares: '需追加买入股数',
      needAmount: '追加买入金额',
      afterShares: '买入后总股数',
      afterInvest: '买入后总投资额',
      afterAvg: '买入后平均价',
      avgDrop: '平均价降幅',
      curRatio: '当前持仓的 {x} 倍',
      targetFeeNote: '目标均价反算按不含手续费和税费的价格计算。',
      msgNeedAll: '请将当前持股数、平均价、追加买入价和目标均价都填写为大于 0 的数。',
      msgTargetHigh: '目标均价须低于当前平均价才能拉低均价。请输入低于当前平均价的目标。',
      msgAlready: '当前平均价已经是目标均价，无需追加买入。',
      msgAddHigh: '追加买入价须低于当前平均价才能拉低均价。请输入低于当前平均价的买入价。',
      msgBelowAdd: '目标均价须高于追加买入价。请输入介于追加买入价与当前平均价之间的数值。',
      calcFormula: '追加股数 = 当前股数 × (目标均价 − 当前平均价) ÷ (追加买入价 − 目标均价)',
      calcFormulaSub: '{q0} × ({pt} − {p0}) ÷ ({p1} − {pt}) = {x}',
      colRound: '次数',
      priceLabel: '买入价',
      qtyLabel: '数量',
      amountCol: '买入金额',
      weightCol: '占比',
      totalRow: '合计',
      kindCol: '项目',
      rowHeld: '当前持仓',
      rowAdd: '追加买入',
      rowAfter: '买入后合计',
      avgFormula: '平均价 = 总买入金额 ÷ 总持股数 = {cost} ÷ {shares} = {avg}',
      bepFormula: 'BEP = 总投资额 ÷ (总持股数 × (1 − 卖出费率%)) = {inv} ÷ ({shares} × (1 − {sf}%)) = {bep}',
      bepFormulaNoFee: 'BEP = 总投资额 ÷ 总持股数 = {inv} ÷ {shares} = {bep}',
      copied: '已复制结果。',
      linkCopied: '已复制分享链接。',
      copyFail: '复制失败。',
      resetDone: '已恢复默认值。',
      sumTitle: '股票补仓·均价计算器',
      shareTail: '分享链接'
    },
    en: {
      rowLabel: 'Buy {n}',
      delRow: 'Remove buy {n}',
      priceAria: 'Buy {n} price',
      qtyAria: 'Buy {n} quantity',
      pricePh: 'Price',
      qtyPh: 'Qty',
      shareUnit: ' shares',
      addRow: '+ Add purchase',
      maxRows: 'You can add up to 20 purchases.',
      avgLabel: 'Average cost per share',
      avgFeeLabel: 'Average incl. buy fee',
      sharesLabel: 'Total shares',
      costLabel: 'Total purchase',
      feeLabel: 'Buy fee',
      investedLabel: 'Total invested',
      bepLabel: 'Break-even price (BEP)',
      valueLabel: 'Market value',
      pnlLabel: 'Unrealized P/L',
      retLabel: 'Return',
      gaugeAvg: 'Average (before fees)',
      gaugeBep: 'Break-even (BEP)',
      gaugeCur: 'Current price',
      costSub: 'Purchase {a} + fee {b}',
      noRows: 'Enter a price and quantity for at least one purchase.',
      curEmpty: 'Enter the current price to see unrealized P/L and return.',
      feeTooHigh: 'Sell fee + tax must be under 100% to calculate the BEP.',
      bepHigh: 'Current price is {pct} above the BEP. Selling now nets about <strong>{net}</strong> after fees and taxes.',
      bepLow: 'Current price is {pct} below the BEP. Selling now nets about <strong>{net}</strong> after fees and taxes.',
      needShares: 'Shares to buy',
      needAmount: 'Amount to buy',
      afterShares: 'Total shares after',
      afterInvest: 'Total invested after',
      afterAvg: 'Average price after',
      avgDrop: 'Average drop',
      curRatio: '{x}× your current position',
      targetFeeNote: 'The target solver uses average prices before fees and taxes.',
      msgNeedAll: 'Enter a quantity, average price, add price and target price greater than 0.',
      msgTargetHigh: 'The target price must be lower than your current average to bring the average down.',
      msgAlready: 'Your current average already equals the target price — no extra purchase needed.',
      msgAddHigh: 'The add price must be lower than your current average to lower the average.',
      msgBelowAdd: 'The target price must be higher than the add price. Enter a value between the add price and your current average.',
      calcFormula: 'Shares to buy = current shares × (target − current average) ÷ (add price − target)',
      calcFormulaSub: '{q0} × ({pt} − {p0}) ÷ ({p1} − {pt}) = {x}',
      colRound: 'Buy',
      priceLabel: 'Price',
      qtyLabel: 'Qty',
      amountCol: 'Amount',
      weightCol: 'Weight',
      totalRow: 'Total',
      kindCol: 'Item',
      rowHeld: 'Current holding',
      rowAdd: 'New purchase',
      rowAfter: 'After purchase',
      avgFormula: 'Average = total purchase ÷ total shares = {cost} ÷ {shares} = {avg}',
      bepFormula: 'BEP = total invested ÷ (total shares × (1 − sell fee & tax %)) = {inv} ÷ ({shares} × (1 − {sf}%)) = {bep}',
      bepFormulaNoFee: 'BEP = total invested ÷ total shares = {inv} ÷ {shares} = {bep}',
      copied: 'Result copied.',
      linkCopied: 'Share link copied.',
      copyFail: 'Copy failed.',
      resetDone: 'Reset to defaults.',
      sumTitle: 'Stock Average Down & Break-Even Calculator',
      shareTail: 'Share link'
    },
    ja: {
      rowLabel: '{n}回目',
      delRow: '{n}回目を削除',
      priceAria: '{n}回目の買付価格',
      qtyAria: '{n}回目の数量',
      pricePh: '買付価格',
      qtyPh: '数量',
      shareUnit: '株',
      addRow: '+ 買い増しを追加',
      maxRows: '最大20件まで追加できます。',
      avgLabel: '平均取得単価',
      avgFeeLabel: '手数料込み平均単価',
      sharesLabel: '合計保有株数',
      costLabel: '合計買付額',
      feeLabel: '買付手数料',
      investedLabel: '合計投資額',
      bepLabel: '損益分岐点 (BEP)',
      valueLabel: '時価評価額',
      pnlLabel: '評価損益',
      retLabel: '損益率',
      gaugeAvg: '平均単価 (手数料前)',
      gaugeBep: '損益分岐点 (BEP)',
      gaugeCur: '現在値',
      costSub: '買付額 {a} + 手数料 {b}',
      noRows: '買付価格と数量を1件以上入力してください。',
      curEmpty: '現在値を入力すると評価損益と損益率を表示します。',
      feeTooHigh: 'BEPを計算するには売却手数料・税金率を100%未満にしてください。',
      bepHigh: '現在値はBEPより {pct} 高いです。今売ると手数料・税金控除後は約 <strong>{net}</strong> です。',
      bepLow: '現在値はBEPより {pct} 低いです。今売ると手数料・税金控除後は約 <strong>{net}</strong> です。',
      needShares: '追加購入が必要な株数',
      needAmount: '追加買付金額',
      afterShares: '購入後の合計株数',
      afterInvest: '購入後の合計投資額',
      afterAvg: '購入後の平均単価',
      avgDrop: '平均単価の下げ幅',
      curRatio: '現在保有の {x} 倍',
      targetFeeNote: '目標平均単価の逆算は手数料・税金を含まない平均単価で計算します。',
      msgNeedAll: '現在の保有株数・平均単価・追加買付価格・目標単価をすべて0より大きい値で入力してください。',
      msgTargetHigh: '平均単価を下げるには、目標単価を現在の平均単価より低く設定してください。',
      msgAlready: '現在の平均単価がすでに目標単価です。追加購入は不要です。',
      msgAddHigh: '平均単価を下げるには、追加買付価格を現在の平均単価より低くしてください。',
      msgBelowAdd: '目標単価は追加買付価格より高く設定してください。追加買付価格と現在の平均単価の間の値を入力してください。',
      calcFormula: '追加株数 = 現在の株数 × (目標単価 − 現在平均単価) ÷ (追加買付価格 − 目標単価)',
      calcFormulaSub: '{q0} × ({pt} − {p0}) ÷ ({p1} − {pt}) = {x}',
      colRound: '回数',
      priceLabel: '買付価格',
      qtyLabel: '数量',
      amountCol: '買付金額',
      weightCol: '比率',
      totalRow: '合計',
      kindCol: '区分',
      rowHeld: '現在保有',
      rowAdd: '追加買付',
      rowAfter: '購入後合計',
      avgFormula: '平均単価 = 合計買付額 ÷ 合計保有株数 = {cost} ÷ {shares} = {avg}',
      bepFormula: 'BEP = 合計投資額 ÷ (合計保有株数 × (1 − 売却手数料・税金%)) = {inv} ÷ ({shares} × (1 − {sf}%)) = {bep}',
      bepFormulaNoFee: 'BEP = 合計投資額 ÷ 合計保有株数 = {inv} ÷ {shares} = {bep}',
      copied: '結果をコピーしました。',
      linkCopied: '共有リンクをコピーしました。',
      copyFail: 'コピーに失敗しました。',
      resetDone: '初期値に戻しました。',
      sumTitle: '株式ナンピン買い・平均取得単価計算機',
      shareTail: '共有リンク'
    }
  }[lang];

  /* Currency-specific general example presets (not personal data). */
  var PRESETS = {
    KRW: { rows: [[70000, 10], [60000, 20]], buyFee: 0.015, sellFee: 0.18, currentPrice: 64000, tqty: 10, tavg: 70000, tadd: 60000, ttgt: 65000 },
    USD: { rows: [[185, 10], [165, 15]], buyFee: 0, sellFee: 0.02, currentPrice: 170, tqty: 10, tavg: 185, tadd: 165, ttgt: 175 },
    JPY: { rows: [[3200, 100], [2800, 200]], buyFee: 0, sellFee: 0, currentPrice: 2900, tqty: 100, tavg: 3200, tadd: 2800, ttgt: 3000 },
    CNY: { rows: [[12.5, 1000], [10.8, 2000]], buyFee: 0.025, sellFee: 0.08, currentPrice: 11.2, tqty: 1000, tavg: 12.5, tadd: 10.8, ttgt: 11.65 }
  };

  var state = {
    cur: LANG_CUR,
    mode: 'avg',
    rows: [],
    buyFee: '0',
    sellFee: '0',
    currentPrice: '',
    tqty: '',
    tavg: '',
    tadd: '',
    ttgt: ''
  };

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function escAttr(s) {
    return esc(s).replace(/"/g, '&quot;');
  }

  function tf(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
  }

  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function trimNum(v) {
    if (!isFinite(v)) return '0';
    return String(Math.round(v * 10000) / 10000);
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

  function fmtPrice(v) {
    if (!isFinite(v)) return '—';
    if (state.cur === 'USD') return '$' + fmtNum(v, 2);
    return fmtNum(v, 2) + CUR_UNIT[state.cur];
  }

  function fmtAmount(v) {
    if (!isFinite(v)) return '—';
    if (state.cur === 'USD') return '$' + fmtNum(v, 2);
    if (state.cur === 'CNY') return fmtNum(v, 2) + '元';
    return fmtNum(v, 0) + CUR_UNIT[state.cur];
  }

  function fmtSignedAmount(v) {
    if (!isFinite(v)) return '—';
    var r = Math.round(v * 100) / 100;
    var sign = r > 0 ? '+' : r < 0 ? '−' : '';
    return sign + fmtAmount(Math.abs(r));
  }

  function fmtSignedPct(v) {
    if (!isFinite(v)) return '—';
    var r = Math.round(v * 100) / 100;
    var sign = r > 0 ? '+' : r < 0 ? '−' : '';
    return sign + fmtNum(Math.abs(r), 2) + '%';
  }

  function fmtPct(v) {
    if (!isFinite(v)) return '—';
    return fmtNum(v, 2) + '%';
  }

  function sharesText(v) {
    var n = fmtNum(v, 4);
    if (lang === 'en') return n + (Math.abs(v - 1) < 1e-9 ? ' share' : ' shares');
    return n + T.shareUnit;
  }

  /* ---------- presets & state ---------- */

  function applyPreset(cur) {
    var p = PRESETS[cur] || PRESETS.KRW;
    state.cur = cur;
    state.mode = 'avg';
    state.rows = p.rows.map(function (r) { return { price: String(r[0]), qty: String(r[1]) }; });
    state.buyFee = String(p.buyFee);
    state.sellFee = String(p.sellFee);
    state.currentPrice = String(p.currentPrice);
    state.tqty = String(p.tqty);
    state.tavg = String(p.tavg);
    state.tadd = String(p.tadd);
    state.ttgt = String(p.ttgt);
  }

  function loadStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return false;
      if (CURS.indexOf(o.cur) >= 0) state.cur = o.cur;
      if (o.mode === 'avg' || o.mode === 'target') state.mode = o.mode;
      if (Array.isArray(o.rows) && o.rows.length) {
        var rows = [];
        o.rows.slice(0, MAX_ROWS).forEach(function (r) {
          if (r && typeof r === 'object') {
            rows.push({
              price: r.price == null ? '' : String(r.price),
              qty: r.qty == null ? '' : String(r.qty)
            });
          }
        });
        if (rows.length) state.rows = rows;
      }
      ['buyFee', 'sellFee', 'currentPrice', 'tqty', 'tavg', 'tadd', 'ttgt'].forEach(function (k) {
        if (o[k] != null && (typeof o[k] === 'string' || typeof o[k] === 'number')) state[k] = String(o[k]);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        cur: state.cur,
        mode: state.mode,
        rows: state.rows,
        buyFee: state.buyFee,
        sellFee: state.sellFee,
        currentPrice: state.currentPrice,
        tqty: state.tqty,
        tavg: state.tavg,
        tadd: state.tadd,
        ttgt: state.ttgt
      }));
    } catch (e) {}
  }

  /* ---------- URL params ---------- */

  function stateToParams() {
    var p = [];
    p.push('cur=' + state.cur);
    p.push('m=' + state.mode);
    var rows = [];
    state.rows.forEach(function (r) {
      var pr = num(r.price), q = num(r.qty);
      if (pr > 0 || q > 0) rows.push(trimNum(pr) + ':' + trimNum(q));
    });
    if (rows.length) p.push('b=' + rows.join(','));
    p.push('bf=' + trimNum(num(state.buyFee)));
    p.push('sf=' + trimNum(num(state.sellFee)));
    if (num(state.currentPrice) > 0) p.push('cp=' + trimNum(num(state.currentPrice)));
    if (state.mode === 'target') {
      p.push('tq=' + trimNum(num(state.tqty)));
      p.push('ta=' + trimNum(num(state.tavg)));
      p.push('tn=' + trimNum(num(state.tadd)));
      p.push('tt=' + trimNum(num(state.ttgt)));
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
    if (q.has('cur')) {
      var cv = (q.get('cur') || '').toUpperCase();
      if (CURS.indexOf(cv) >= 0) { state.cur = cv; touched = true; }
    }
    if (q.has('m')) {
      var mv = (q.get('m') || '').toLowerCase();
      if (mv === 'avg' || mv === 'target') { state.mode = mv; touched = true; }
    }
    if (q.has('b')) {
      var parts = (q.get('b') || '').split(',');
      var rows = [];
      parts.forEach(function (seg) {
        var kv = seg.split(':');
        if (kv.length === 2) {
          var pr = parseFloat(kv[0]), qv = parseFloat(kv[1]);
          rows.push({
            price: isFinite(pr) && pr > 0 ? trimNum(pr) : '',
            qty: isFinite(qv) && qv > 0 ? trimNum(qv) : ''
          });
        }
      });
      if (rows.length && rows.length <= MAX_ROWS) { state.rows = rows; touched = true; }
    }
    [['bf', 'buyFee'], ['sf', 'sellFee'], ['cp', 'currentPrice'], ['tq', 'tqty'], ['ta', 'tavg'], ['tn', 'tadd'], ['tt', 'ttgt']].forEach(function (pair) {
      if (q.has(pair[0])) {
        var v = parseFloat(q.get(pair[0]));
        if (isFinite(v) && v >= 0) { state[pair[1]] = String(v); touched = true; }
      }
    });
    return touched;
  }

  var urlTimer = null;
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

  /* ---------- math ---------- */

  function computeAvg() {
    var shares = 0, cost = 0;
    var lines = [];
    state.rows.forEach(function (r, i) {
      var p = num(r.price), q = num(r.qty);
      if (p > 0 && q > 0) {
        var amt = p * q;
        shares += q;
        cost += amt;
        lines.push({ n: i + 1, price: p, qty: q, amount: amt });
      }
    });
    var avg = shares > 0 ? cost / shares : NaN;
    var bf = clamp(num(state.buyFee), 0, 100);
    var sf = clamp(num(state.sellFee), 0, 100);
    var feeAmt = cost * bf / 100;
    var invested = cost + feeAmt;
    var avgFee = shares > 0 ? invested / shares : NaN;
    var bep = (shares > 0 && sf < 100) ? invested / (shares * (1 - sf / 100)) : NaN;
    var cp = num(state.currentPrice);
    var value = cp > 0 ? cp * shares : NaN;
    var pnl = cp > 0 ? value - invested : NaN;
    var ret = (cp > 0 && invested > 0) ? pnl / invested * 100 : NaN;
    var netSell = (cp > 0 && sf < 100) ? cp * shares * (1 - sf / 100) - invested : NaN;
    var bepGap = (cp > 0 && isFinite(bep) && bep > 0) ? (cp / bep - 1) * 100 : NaN;
    return {
      shares: shares, cost: cost, bf: bf, sf: sf, feeAmt: feeAmt, invested: invested,
      avg: avg, avgFee: avgFee, bep: bep, cp: cp, value: value, pnl: pnl, ret: ret,
      netSell: netSell, bepGap: bepGap, lines: lines, feeTooHigh: sf >= 100
    };
  }

  function computeTarget() {
    var q0 = num(state.tqty), p0 = num(state.tavg), p1 = num(state.tadd), pt = num(state.ttgt);
    var res = { q0: q0, p0: p0, p1: p1, pt: pt, ok: false, reason: '' };
    if (!(q0 > 0 && p0 > 0 && p1 > 0 && pt > 0)) { res.reason = 'needAll'; return res; }
    if (pt > p0) { res.reason = 'targetHigh'; return res; }
    if (Math.abs(pt - p0) < 1e-9) { res.reason = 'already'; return res; }
    if (p1 >= p0) { res.reason = 'addHigh'; return res; }
    if (pt <= p1) { res.reason = 'belowAdd'; return res; }
    var x = q0 * (pt - p0) / (p1 - pt);
    if (!(x > 0) || !isFinite(x)) { res.reason = 'belowAdd'; return res; }
    res.ok = true;
    res.x = x;
    res.amount = x * p1;
    res.afterShares = q0 + x;
    res.afterCost = q0 * p0 + x * p1;
    res.afterAvg = res.afterCost / res.afterShares;
    res.drop = p0 - pt;
    res.dropPct = (p0 - pt) / p0 * 100;
    res.ratio = x / q0;
    return res;
  }

  function targetMessage(reason) {
    if (reason === 'targetHigh') return T.msgTargetHigh;
    if (reason === 'already') return T.msgAlready;
    if (reason === 'addHigh') return T.msgAddHigh;
    if (reason === 'belowAdd') return T.msgBelowAdd;
    return T.msgNeedAll;
  }

  /* ---------- rendering ---------- */

  function statCell(label, valueHtml, subText, ddClass) {
    return '<div class="stat"><dt>' + esc(label) + '</dt><dd' + (ddClass ? ' class="' + ddClass + '"' : '') + '>' +
      valueHtml + (subText ? '<span class="stat-note">' + esc(subText) + '</span>' : '') + '</dd></div>';
  }

  function pnlClass(v) {
    if (!isFinite(v) || v === 0) return '';
    return v > 0 ? 'profit-txt' : 'loss-txt';
  }

  function gaugeHtml(res) {
    var vals = [res.avg];
    if (isFinite(res.bep)) vals.push(res.bep);
    if (res.cp > 0) vals.push(res.cp);
    var lo = Math.min.apply(null, vals);
    var hi = Math.max.apply(null, vals);
    var span = hi - lo;
    function width(v) { return span > 0 ? 18 + 82 * (v - lo) / span : 100; }
    function row(label, val, cls) {
      return '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(label) +
        '</span><span class="gauge-val">' + esc(fmtPrice(val)) + '</span></div>' +
        '<div class="gauge-track"><span class="gauge-fill ' + cls + '" style="width:' + width(val).toFixed(1) + '%"></span></div></div>';
    }
    var h = '<div class="gauge" aria-hidden="true">';
    h += row(T.gaugeAvg, res.avg, 'gauge-avg');
    if (isFinite(res.bep)) h += row(T.gaugeBep, res.bep, 'gauge-bep');
    if (res.cp > 0) h += row(T.gaugeCur, res.cp, res.cp >= res.bep ? 'gauge-profit' : 'gauge-loss');
    h += '</div>';
    return h;
  }

  function renderAvg(res) {
    if (!(res.shares > 0)) {
      return '<p class="notice notice-info">' + esc(T.noRows) + '</p>';
    }
    var h = '';
    h += '<div class="result-title">' + esc(T.avgLabel) + '</div>';
    h += '<div class="result-total">' + esc(fmtPrice(res.avg)) + '</div>';
    if (res.bf > 0) {
      h += '<p class="result-sub">' + esc(T.avgFeeLabel) + ' <strong>' + esc(fmtPrice(res.avgFee)) + '</strong></p>';
    }
    h += '<dl class="stat-grid">';
    h += statCell(T.sharesLabel, esc(sharesText(res.shares)));
    h += statCell(T.investedLabel, esc(fmtAmount(res.invested)), res.bf > 0 ? tf(T.costSub, { a: fmtAmount(res.cost), b: fmtAmount(res.feeAmt) }) : '');
    h += statCell(T.bepLabel, esc(res.feeTooHigh ? '—' : fmtPrice(res.bep)));
    if (res.cp > 0) {
      h += statCell(T.valueLabel, esc(fmtAmount(res.value)));
      h += statCell(T.pnlLabel, esc(fmtSignedAmount(res.pnl)) + ' <small>(' + esc(fmtSignedPct(res.ret)) + ')</small>', '', pnlClass(res.pnl));
      h += statCell(T.retLabel, esc(fmtSignedPct(res.ret)), '', pnlClass(res.ret));
    } else {
      h += statCell(T.valueLabel, '—');
      h += statCell(T.pnlLabel, '—');
      h += statCell(T.retLabel, '—');
    }
    h += '</dl>';
    if (res.feeTooHigh) {
      h += '<p class="notice notice-warn">' + esc(T.feeTooHigh) + '</p>';
    } else if (res.cp > 0 && isFinite(res.bep)) {
      var pctTxt = fmtNum(Math.abs(res.bepGap), 2) + '%';
      var note = res.bepGap >= 0 ? T.bepHigh : T.bepLow;
      h += '<p class="notice ' + (res.bepGap >= 0 ? 'notice-ok' : 'notice-warn') + '">' +
        tf(note, { pct: pctTxt, net: esc(fmtSignedAmount(res.netSell)) }) + '</p>';
    } else if (res.cp > 0) {
      h += '<p class="notice notice-info">' + esc(T.curEmpty) + '</p>';
    } else {
      h += '<p class="notice notice-info">' + esc(T.curEmpty) + '</p>';
    }
    h += gaugeHtml(res);
    return h;
  }

  function renderTarget(tg) {
    if (!tg.ok) {
      return '<p class="notice notice-warn">' + esc(targetMessage(tg.reason)) + '</p>';
    }
    var h = '';
    h += '<div class="result-title">' + esc(T.needShares) + '</div>';
    h += '<div class="result-total">' + esc(sharesText(tg.x)) + '</div>';
    h += '<p class="result-sub">' + esc(tf(T.curRatio, { x: fmtNum(tg.ratio, 2) })) + '</p>';
    h += '<dl class="stat-grid">';
    h += statCell(T.needAmount, esc(fmtAmount(tg.amount)));
    h += statCell(T.afterShares, esc(sharesText(tg.afterShares)));
    h += statCell(T.afterInvest, esc(fmtAmount(tg.afterCost)), T.afterAvg + ' ' + fmtPrice(tg.afterAvg));
    h += statCell(T.avgDrop, esc(fmtPrice(tg.drop)) + ' <small>(' + esc(fmtNum(tg.dropPct, 2)) + '%)</small>');
    h += '</dl>';
    h += '<p class="notice notice-info">' + esc(T.targetFeeNote) + '</p>';
    return h;
  }

  function renderBreakdownAvg(res) {
    if (!res.lines.length) {
      return '<p class="notice notice-info">' + esc(T.noRows) + '</p>';
    }
    var h = '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>' + esc(T.colRound) + '</th>' +
      '<th class="num">' + esc(T.priceLabel) + '</th>' +
      '<th class="num">' + esc(T.qtyLabel) + '</th>' +
      '<th class="num">' + esc(T.amountCol) + '</th>' +
      '<th class="num">' + esc(T.weightCol) + '</th>' +
      '</tr></thead><tbody>';
    res.lines.forEach(function (l) {
      h += '<tr><th>' + esc(tf(T.rowLabel, { n: l.n })) + '</th>' +
        '<td class="num">' + esc(fmtPrice(l.price)) + '</td>' +
        '<td class="num">' + esc(sharesText(l.qty)) + '</td>' +
        '<td class="num">' + esc(fmtAmount(l.amount)) + '</td>' +
        '<td class="num">' + esc(fmtPct(l.amount / res.cost * 100)) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><th>' + esc(T.totalRow) + '</th>' +
      '<td class="num">' + esc(fmtPrice(res.avg)) + '</td>' +
      '<td class="num">' + esc(sharesText(res.shares)) + '</td>' +
      '<td class="num">' + esc(fmtAmount(res.cost)) + '</td>' +
      '<td class="num">100%</td></tr></tfoot></table></div>';
    h += '<div class="formula">';
    h += '<p>' + tf(esc(T.avgFormula), {
      cost: '<strong>' + esc(fmtAmount(res.cost)) + '</strong>',
      shares: '<strong>' + esc(sharesText(res.shares)) + '</strong>',
      avg: '<span class="formula-eq">' + esc(fmtPrice(res.avg)) + '</span>'
    }) + '</p>';
    if (!res.feeTooHigh) {
      var bepLine = res.sf > 0
        ? tf(T.bepFormula, {
          inv: '<strong>' + esc(fmtAmount(res.invested)) + '</strong>',
          shares: '<strong>' + esc(sharesText(res.shares)) + '</strong>',
          sf: esc(fmtNum(res.sf, 3)),
          bep: '<span class="formula-eq">' + esc(fmtPrice(res.bep)) + '</span>'
        })
        : tf(T.bepFormulaNoFee, {
          inv: '<strong>' + esc(fmtAmount(res.invested)) + '</strong>',
          shares: '<strong>' + esc(sharesText(res.shares)) + '</strong>',
          bep: '<span class="formula-eq">' + esc(fmtPrice(res.bep)) + '</span>'
        });
      h += '<p>' + bepLine + '</p>';
    }
    h += '</div>';
    return h;
  }

  function renderBreakdownTarget(tg) {
    var formula = '<div class="formula"><p><strong>' + esc(T.calcFormula) + '</strong></p>';
    if (tg.ok) {
      formula += '<p>' + tf(esc(T.calcFormulaSub), {
        q0: esc(sharesText(tg.q0)),
        pt: esc(fmtPrice(tg.pt)),
        p0: esc(fmtPrice(tg.p0)),
        p1: esc(fmtPrice(tg.p1)),
        x: '<span class="formula-eq">' + esc(sharesText(tg.x)) + '</span>'
      }) + '</p></div>';
      var h = '<div class="table-wrap"><table class="data-table"><thead><tr>' +
        '<th>' + esc(T.kindCol) + '</th>' +
        '<th class="num">' + esc(T.qtyLabel) + '</th>' +
        '<th class="num">' + esc(T.priceLabel) + '</th>' +
        '<th class="num">' + esc(T.amountCol) + '</th>' +
        '</tr></thead><tbody>';
      h += '<tr><th>' + esc(T.rowHeld) + '</th><td class="num">' + esc(sharesText(tg.q0)) + '</td><td class="num">' + esc(fmtPrice(tg.p0)) + '</td><td class="num">' + esc(fmtAmount(tg.q0 * tg.p0)) + '</td></tr>';
      h += '<tr><th>' + esc(T.rowAdd) + '</th><td class="num">' + esc(sharesText(tg.x)) + '</td><td class="num">' + esc(fmtPrice(tg.p1)) + '</td><td class="num">' + esc(fmtAmount(tg.amount)) + '</td></tr>';
      h += '</tbody><tfoot><tr><th>' + esc(T.rowAfter) + '</th><td class="num">' + esc(sharesText(tg.afterShares)) + '</td><td class="num">' + esc(fmtPrice(tg.afterAvg)) + '</td><td class="num">' + esc(fmtAmount(tg.afterCost)) + '</td></tr></tfoot></table></div>';
      h += formula;
      return h;
    }
    formula += '</div>';
    return '<p class="notice notice-warn">' + esc(targetMessage(tg.reason)) + '</p>' + formula;
  }

  function render() {
    var avg = computeAvg();
    var summaryEl = document.getElementById('summary-body');
    var breakdownEl = document.getElementById('breakdown-body');
    if (state.mode === 'target') {
      var tg = computeTarget();
      if (summaryEl) summaryEl.innerHTML = renderTarget(tg);
      if (breakdownEl) breakdownEl.innerHTML = renderBreakdownTarget(tg);
    } else {
      if (summaryEl) summaryEl.innerHTML = renderAvg(avg);
      if (breakdownEl) breakdownEl.innerHTML = renderBreakdownAvg(avg);
    }
    saveState();
    updateUrl();
  }

  /* ---------- form sync & rows ---------- */

  function applyCurUnits() {
    var units = document.querySelectorAll('.js-cur-unit');
    for (var i = 0; i < units.length; i++) units[i].textContent = CUR_UNIT[state.cur];
  }

  function rebuildRows() {
    var wrap = document.getElementById('buy-rows');
    if (!wrap) return;
    var html = '';
    state.rows.forEach(function (r, i) {
      var amt = num(r.price) * num(r.qty);
      html += '<div class="buy-row" data-i="' + i + '">' +
        '<div class="buy-row-head">' +
          '<span class="row-num">' + esc(tf(T.rowLabel, { n: i + 1 })) + '</span>' +
          '<span class="row-amount">' + (amt > 0 ? esc(fmtAmount(amt)) : '') + '</span>' +
          (state.rows.length > 1 ? '<button type="button" class="row-del" data-del="' + i + '" aria-label="' + escAttr(tf(T.delRow, { n: i + 1 })) + '">×</button>' : '') +
        '</div>' +
        '<div class="buy-row-fields">' +
          '<div class="input-unit"><input class="in-price" type="number" inputmode="decimal" min="0" step="any" placeholder="' + escAttr(T.pricePh) + '" aria-label="' + escAttr(tf(T.priceAria, { n: i + 1 })) + '" value="' + escAttr(r.price) + '"><span class="unit js-cur-unit">' + CUR_UNIT[state.cur] + '</span></div>' +
          '<span class="row-times" aria-hidden="true">×</span>' +
          '<div class="input-unit"><input class="in-qty" type="number" inputmode="decimal" min="0" step="any" placeholder="' + escAttr(T.qtyPh) + '" aria-label="' + escAttr(tf(T.qtyAria, { n: i + 1 })) + '" value="' + escAttr(r.qty) + '"><span class="unit">' + esc(T.shareUnit) + '</span></div>' +
        '</div>' +
      '</div>';
    });
    wrap.innerHTML = html;
    var addBtn = document.getElementById('btn-add-row');
    if (addBtn) addBtn.disabled = state.rows.length >= MAX_ROWS;
  }

  function setInputValue(id, v) {
    var el = document.getElementById(id);
    if (el) el.value = v == null ? '' : v;
  }

  function syncForm() {
    var cbtns = document.querySelectorAll('.cur-btn');
    for (var i = 0; i < cbtns.length; i++) {
      var on = cbtns[i].getAttribute('data-cur') === state.cur;
      cbtns[i].classList.toggle('is-active', on);
      cbtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var mtabs = document.querySelectorAll('.mode-tab');
    for (var j = 0; j < mtabs.length; j++) {
      var act = mtabs[j].getAttribute('data-mode') === state.mode;
      mtabs[j].classList.toggle('is-active', act);
      mtabs[j].setAttribute('aria-selected', act ? 'true' : 'false');
    }
    var pa = document.getElementById('panel-avg');
    var pt = document.getElementById('panel-target');
    if (pa) pa.hidden = state.mode !== 'avg';
    if (pt) pt.hidden = state.mode !== 'target';

    setInputValue('in-buyfee', state.buyFee);
    setInputValue('in-sellfee', state.sellFee);
    setInputValue('in-current', state.currentPrice);
    setInputValue('in-tqty', state.tqty);
    setInputValue('in-tavg', state.tavg);
    setInputValue('in-tadd', state.tadd);
    setInputValue('in-ttgt', state.ttgt);

    applyCurUnits();
    rebuildRows();
  }

  /* ---------- actions ---------- */

  function setMode(m) {
    state.mode = m === 'target' ? 'target' : 'avg';
    var mtabs = document.querySelectorAll('.mode-tab');
    for (var j = 0; j < mtabs.length; j++) {
      var act = mtabs[j].getAttribute('data-mode') === state.mode;
      mtabs[j].classList.toggle('is-active', act);
      mtabs[j].setAttribute('aria-selected', act ? 'true' : 'false');
    }
    var pa = document.getElementById('panel-avg');
    var pt = document.getElementById('panel-target');
    if (pa) pa.hidden = state.mode !== 'avg';
    if (pt) pt.hidden = state.mode !== 'target';
    render();
  }

  function setCur(c) {
    if (CURS.indexOf(c) < 0) return;
    state.cur = c;
    var cbtns = document.querySelectorAll('.cur-btn');
    for (var i = 0; i < cbtns.length; i++) {
      var on = cbtns[i].getAttribute('data-cur') === state.cur;
      cbtns[i].classList.toggle('is-active', on);
      cbtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    applyCurUnits();
    rebuildRows();
    render();
  }

  function addRow() {
    if (state.rows.length >= MAX_ROWS) { toast(T.maxRows); return; }
    var cp = num(state.currentPrice);
    state.rows.push({ price: cp > 0 ? String(cp) : '', qty: '' });
    rebuildRows();
    render();
    var wrap = document.getElementById('buy-rows');
    if (!wrap) return;
    var rowsEls = wrap.querySelectorAll('.buy-row');
    var last = rowsEls[rowsEls.length - 1];
    if (!last) return;
    var targetEl = cp > 0 ? last.querySelector('.in-qty') : last.querySelector('.in-price');
    if (targetEl) { try { targetEl.focus(); } catch (e) {} }
    if (last.scrollIntoView) { try { last.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }

  function removeRow(i) {
    if (state.rows.length <= 1) return;
    if (!(i >= 0 && i < state.rows.length)) return;
    state.rows.splice(i, 1);
    rebuildRows();
    render();
  }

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
    } else {
      fallback();
    }
  }

  function buildSummaryText() {
    var lines = [];
    lines.push('[' + T.sumTitle + ']');
    if (state.mode === 'avg') {
      var res = computeAvg();
      if (!(res.shares > 0)) return T.noRows;
      lines.push(T.avgLabel + ': ' + fmtPrice(res.avg));
      if (res.bf > 0) lines.push(T.avgFeeLabel + ': ' + fmtPrice(res.avgFee));
      lines.push(T.sharesLabel + ': ' + sharesText(res.shares));
      lines.push(T.costLabel + ': ' + fmtAmount(res.cost));
      lines.push(T.investedLabel + ': ' + fmtAmount(res.invested) + (res.bf > 0 ? ' (' + T.feeLabel + ' ' + fmtAmount(res.feeAmt) + ')' : ''));
      lines.push(T.bepLabel + ': ' + (isFinite(res.bep) ? fmtPrice(res.bep) : '—'));
      if (res.cp > 0) {
        lines.push(T.valueLabel + ': ' + fmtAmount(res.value));
        lines.push(T.pnlLabel + ': ' + fmtSignedAmount(res.pnl) + ' (' + fmtSignedPct(res.ret) + ')');
        if (isFinite(res.netSell)) lines.push(T.bepLabel + ' · ' + T.pnlLabel + ': ' + fmtSignedAmount(res.netSell));
      }
    } else {
      var tg = computeTarget();
      if (!tg.ok) {
        lines.push(targetMessage(tg.reason));
      } else {
        lines.push(T.needShares + ': ' + sharesText(tg.x));
        lines.push(T.needAmount + ': ' + fmtAmount(tg.amount));
        lines.push(T.afterShares + ': ' + sharesText(tg.afterShares));
        lines.push(T.afterInvest + ': ' + fmtAmount(tg.afterCost));
        lines.push(T.avgDrop + ': ' + fmtPrice(tg.drop) + ' (' + fmtNum(tg.dropPct, 2) + '%)');
      }
    }
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    applyPreset(LANG_CUR);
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
        var map = {
          'in-buyfee': 'buyFee', 'in-sellfee': 'sellFee', 'in-current': 'currentPrice',
          'in-tqty': 'tqty', 'in-tavg': 'tavg', 'in-tadd': 'tadd', 'in-ttgt': 'ttgt'
        };
        if (map[t.id]) {
          state[map[t.id]] = t.value;
          render();
        }
      });
    }

    var rowsWrap = document.getElementById('buy-rows');
    if (rowsWrap) {
      rowsWrap.addEventListener('input', function (e) {
        var t = e.target;
        var row = t && t.closest ? t.closest('.buy-row') : null;
        if (!row) return;
        var i = parseInt(row.getAttribute('data-i'), 10);
        if (!state.rows[i]) return;
        if (t.classList.contains('in-price')) state.rows[i].price = t.value;
        else if (t.classList.contains('in-qty')) state.rows[i].qty = t.value;
        else return;
        var amt = num(state.rows[i].price) * num(state.rows[i].qty);
        var amtEl = row.querySelector('.row-amount');
        if (amtEl) amtEl.textContent = amt > 0 ? fmtAmount(amt) : '';
        render();
      });
      rowsWrap.addEventListener('click', function (e) {
        var del = e.target && e.target.closest ? e.target.closest('.row-del') : null;
        if (!del) return;
        var i = parseInt(del.getAttribute('data-del'), 10);
        if (!isNaN(i)) removeRow(i);
      });
    }

    var addBtn = document.getElementById('btn-add-row');
    if (addBtn) addBtn.addEventListener('click', addRow);

    var curWrap = document.getElementById('cur-switch');
    if (curWrap) {
      curWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.cur-btn') : null;
        if (!btn) return;
        setCur(btn.getAttribute('data-cur'));
      });
    }

    var modeWrap = document.getElementById('mode-tabs');
    if (modeWrap) {
      modeWrap.addEventListener('click', function (e) {
        var tab = e.target && e.target.closest ? e.target.closest('.mode-tab') : null;
        if (!tab) return;
        setMode(tab.getAttribute('data-mode'));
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
    applyPreset(LANG_CUR);
    loadStorage();
    readParams();
    syncForm();
    bind();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
