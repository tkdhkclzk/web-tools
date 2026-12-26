/* US Stock Capital Gains Tax Calculator — shared logic (KO / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser.
   - KO: Korean resident, overseas (US) stock transfer income tax
         22% (national 20% + local 2%), annual basic deduction 2,500,000 KRW, gain/loss netting.
   - EN: US federal capital gains (short-term ordinary bracket / long-term 0-15-20%),
         optional state tax and 3.8% NIIT, netting and loss harvesting.
   - JA: 上場株式等の譲渡所得 20.315% (所得税15% + 復興0.315% + 住民税5%), 損益通算, NISA comparison. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var lang = (htmlEl.lang || 'ko').toLowerCase();
  if (lang.indexOf('ja') === 0) lang = 'ja';
  else if (lang.indexOf('en') === 0) lang = 'en';
  else lang = 'ko';

  var MODE = { ko: 'kr', en: 'us', ja: 'jp' }[lang];
  var HAS_FX = (MODE !== 'us');
  var CUR = { ko: 'KRW', en: 'USD', ja: 'JPY' }[lang];
  var STORAGE_KEY = 'us-stock-tax:v1:' + lang;
  var MAX_ROWS = 20;
  var KR_RATE = 0.22, KR_NAT = 0.20, KR_LOC = 0.02;
  var JP_RATE = 0.20315, JP_INC = 0.15315, JP_RES = 0.05;

  function blankRow() {
    return { name: '', buyAmt: '', sellAmt: '', buyPrice: '', sellPrice: '', qty: '', fee: '', buyRate: '', sellRate: '' };
  }

  var DEFAULTS = {
    ko: {
      fx: 1400, deduction: 2500000, extraLoss: '', mode: 'amount',
      rows: [
        { name: '예시 배당 ETF', buyAmt: '10000', sellAmt: '15000', fee: '15' },
        { name: '예시 성장주', buyAmt: '8000', sellAmt: '7000', fee: '10' },
        { name: '예시 기술주', buyAmt: '5000', sellAmt: '5800', fee: '8' }
      ]
    },
    en: {
      fx: 1, deduction: 0, extraLoss: '', mode: 'amount',
      holding: 'short', fedRate: 22, ltBracket: 15, stateRate: 0, niit: false,
      rows: [
        { name: 'EXAMPLE ETF', buyAmt: '10000', sellAmt: '15000', fee: '15' },
        { name: 'EXAMPLE GROWTH', buyAmt: '8000', sellAmt: '7000', fee: '10' },
        { name: 'EXAMPLE TECH', buyAmt: '5000', sellAmt: '5800', fee: '8' }
      ]
    },
    ja: {
      fx: 150, deduction: 0, extraLoss: '', mode: 'amount',
      rows: [
        { name: '例：米国ETF A', buyAmt: '10000', sellAmt: '15000', fee: '15' },
        { name: '例：米国株 B', buyAmt: '8000', sellAmt: '7000', fee: '10' },
        { name: '例：米国株 C', buyAmt: '5000', sellAmt: '5800', fee: '8' }
      ]
    }
  }[lang];

  function normRow(r) {
    var b = blankRow();
    if (!r || typeof r !== 'object') return b;
    ['name', 'buyAmt', 'sellAmt', 'buyPrice', 'sellPrice', 'qty', 'fee', 'buyRate', 'sellRate'].forEach(function (k) {
      b[k] = r[k] == null ? '' : String(r[k]);
    });
    return b;
  }

  function cloneRows(rows) {
    return rows.map(function (r) { return normRow(r); });
  }

  var state = {
    fx: DEFAULTS.fx,
    deduction: DEFAULTS.deduction,
    extraLoss: DEFAULTS.extraLoss,
    mode: DEFAULTS.mode,
    holding: DEFAULTS.holding || 'short',
    fedRate: DEFAULTS.fedRate || 22,
    ltBracket: DEFAULTS.ltBracket || 15,
    stateRate: DEFAULTS.stateRate || 0,
    niit: !!DEFAULTS.niit,
    rows: cloneRows(DEFAULTS.rows)
  };

  /* ---------- i18n strings ---------- */

  var T = {
    ko: {
      rowLabel: '종목 {n}',
      rowAriaName: '{n}번째 종목명 (선택)',
      namePh: '종목명 (선택)',
      buyAmt: '매수금액 (USD)',
      sellAmt: '매도금액 (USD)',
      fee: '수수료 (USD)',
      buyRate: '매수환율',
      sellRate: '매도환율',
      buyPrice: '매수가 (USD)',
      sellPrice: '매도가 (USD)',
      qty: '수량 (주)',
      rowDel: '{n}번째 종목 삭제',
      addRow: '+ 종목 추가',
      maxRows: '종목은 최대 20개까지 입력할 수 있습니다.',
      fxDefault: '기본 환율',
      rowResultLabel: '양도차익',
      rowResultEmpty: '금액을 입력하면 양도차익이 계산됩니다',
      rowResultLoss: '양도손실',
      resTitle: '예상 양도소득세',
      badgeNetting: '손익통산',
      badgeDed: '기본공제 {v}',
      badgeRate: '세율 22%',
      caption: '총 양도차익 <b>{net}</b> − 기본공제 <b>{ded}</b> = 과세표준 <b>{taxable}</b> × <b>22%</b>',
      captionLoss: '손익통산 결과 순손실 <b>{loss}</b> — 낼 세금이 없습니다.',
      captionZero: '매수·매도 금액을 입력하면 손익통산과 예상 양도소득세를 계산합니다.',
      captionFlat: '손익통산 결과 양도차익이 0원이라 낼 세금이 없습니다.',
      noticeFlat: '이익과 손실이 정확히 상계돼 손익통산 양도차익이 0원입니다. 예상 세금은 0원입니다.',
      noticeZero: '아직 입력된 거래가 없습니다. 종목별 매수·매도 금액(또는 단가×수량)을 입력하면 손익통산과 22% 양도소득세를 바로 계산합니다.',
      statProceeds: '총 매도금액 (원환산)',
      statProceedsSub: '총 매수금액 {cost} · 수수료 {fee}',
      statNet: '손익통산 순양도차익',
      statNetSub: '이익 +{g} · 손실 −{l}',
      statNetSubLoss: '이익 +{g} · 손실 −{l} (순손실)',
      statTaxable: '과세표준',
      statTaxableSub: '양도차익 − 기본공제',
      statTaxableSubZero: '양도차익이 기본공제 이하',
      statTax: '예상 양도소득세',
      statTaxSub: '국세 20% {n} · 지방소득세 2% {l}',
      statAfter: '세후 순수익',
      statAfterSub: '양도차익 − 세금',
      statAfterSubLoss: '세금 없음 · 손실 그대로',
      statEff: '실효세율',
      statEffSub: '세금 ÷ 양도차익 (명목 22%)',
      gaugeDed: '기본공제 사용률',
      gaugeDedVal: '{p}% / 한도 {d}',
      gaugeDedOver: '· 한도 초과',
      gaugeLoss: '손실 상계율 (이익 대비 손실)',
      gaugeLossVal: '{p}% · 손실 −{l} / 이익 +{g}',
      noticeLoss: '올해 손익통산 결과가 순손실 <b>{loss}</b>입니다. 해외주식 양도손실은 다음 해로 이월되지 않으므로, 같은 해(1/1~12/31) 안에 이익 종목을 매도해 통산하지 않으면 세금 효과가 사라집니다.',
      noticeNoTax: '양도차익 <b>{net}</b>이 기본공제 <b>{ded}</b> 이하라 예상 세금이 <b>0원</b>입니다. 기본공제 잔여 한도 <b>{rem}</b>만큼 더 수익을 실현해도 세금이 붙지 않습니다.',
      noticeTax: '양도차익 <b>{net}</b>에서 기본공제 <b>{ded}</b>을 빼고 과세표준 <b>{taxable}</b>에 22%를 적용했습니다. 추가 손실을 확정하면 최대 <b>{maxSave}</b>까지 세금을 더 줄일 수 있습니다.',
      cmpTitle1: '현재 (손익통산 + 기본공제)',
      cmpReal1: '세후 순수익 {v}',
      cmpRowTaxable: '과세표준',
      cmpRowNet: '통산 후 양도차익',
      cmpRowRate: '적용 세율',
      cmpRowTax: '예상 세액',
      cmpRowSaving: '절감 세액',
      cmpRowGain: '이익만 합산',
      cmpRowExtra: '추가 손실',
      cmpTitle2: '손익통산 안 함',
      cmpTitle3: '기본공제 미적용',
      cmpTitle4: '추가 손실 확정 후',
      cmpNone: '없음',
      cmpExtraNone: '추가 손실을 입력하면 절감액을 계산합니다',
      cmpNote: '손익통산으로 <b>{net}</b>, 기본공제로 <b>{ded}</b>을 아끼고, 추가 손실 <b>{extra}</b>을 확정하면 <b>{extraSave}</b>을 더 줄일 수 있습니다.',
      cmpNoteNoExtra: '손익통산으로 <b>{net}</b>, 기본공제로 <b>{ded}</b>을 아끼는 중입니다. 추가로 확정할 손실을 입력하면 절감 세액을 계산합니다.',
      tableHeadGain: '순양도차익',
      tableHeadTaxable: '과세표준',
      tableHeadTax: '예상 세액 (22%)',
      tableHeadAfter: '세후 순수익',
      tableHeadEff: '실효세율',
      tableNow: '현재',
      tableNote: '손익통산 후 양도차익을 기준으로 계산한 표입니다. 기본공제 {ded}, 세율 22%(국세 20% + 지방 2%) 적용. 실제 세액은 환율·수수료·다른 해외주식 양도차익에 따라 달라집니다.',
      sumTitle: '미국주식 양도소득세 계산기',
      sumProceeds: '총 매도금액 (원환산)',
      sumCost: '총 매수금액 (원환산)',
      sumFees: '수수료 합계 (원환산)',
      sumGains: '이익 종목 합계',
      sumLosses: '손실 종목 합계',
      sumNet: '손익통산 순양도차익',
      sumDed: '기본공제',
      sumTaxable: '과세표준',
      sumTax: '예상 양도소득세 (22%)',
      sumAfter: '세후 순수익',
      sumEff: '실효세율',
      sumExtra: '추가 손실 확정 절세액',
      sumFx: '적용 환율',
      copied: '결과를 복사했습니다.',
      linkCopied: '공유 링크를 복사했습니다.',
      copyFail: '복사에 실패했습니다.',
      resetDone: '기본 예시로 초기화했습니다.',
      shareTail: '공유 링크'
    },
    en: {
      rowLabel: 'Trade {n}',
      rowAriaName: 'Trade {n} ticker (optional)',
      namePh: 'Ticker (optional)',
      buyAmt: 'Cost basis (USD)',
      sellAmt: 'Sale proceeds (USD)',
      fee: 'Fees (USD)',
      buyRate: 'Buy FX',
      sellRate: 'Sell FX',
      buyPrice: 'Buy price ($)',
      sellPrice: 'Sell price ($)',
      qty: 'Shares',
      rowDel: 'Remove trade {n}',
      addRow: '+ Add trade',
      maxRows: 'You can add up to 20 trades.',
      fxDefault: 'FX',
      rowResultLabel: 'Gain',
      rowResultEmpty: 'Enter an amount to see the gain or loss',
      rowResultLoss: 'Loss',
      resTitle: 'Estimated tax owed',
      badgeNetting: 'Netting applied',
      badgeShort: 'Short-term',
      badgeLong: 'Long-term',
      badgeRate: '{v}% combined',
      caption: 'Net capital gain <b>{net}</b> × <b>{rate}%</b> combined (federal {fed}% + state {st}%{niit})',
      captionLoss: 'Net capital loss of <b>{loss}</b> — no tax owed this year.',
      captionZero: 'Enter your trades to see the estimated tax owed.',
      captionFlat: 'Gains and losses net to exactly $0 — no tax owed.',
      noticeFlat: 'Your gains and losses offset each other exactly, so the net capital gain is $0 and the estimated tax is $0.',
      noticeZero: 'No trades entered yet. Add your cost basis and proceeds (or price × shares) to see the net capital gain and estimated tax.',
      statProceeds: 'Total sale proceeds',
      statProceedsSub: 'Cost basis {cost} · fees {fee}',
      statNet: 'Net capital gain',
      statNetSub: 'Gains +{g} · losses −{l}',
      statNetSubLoss: 'Gains +{g} · losses −{l} (net loss)',
      statTaxable: 'Taxable gain',
      statTaxableSub: 'No annual exemption for US capital gains',
      statTaxableSubZero: 'No positive net gain',
      statTax: 'Estimated tax owed',
      statTaxSub: 'Federal {f} · State {s}{niit}',
      statAfter: 'After-tax profit',
      statAfterSub: 'Net gain − tax',
      statAfterSubLoss: 'No tax · loss as is',
      statEff: 'Effective tax rate',
      statEffSub: 'Tax ÷ net gain',
      gaugeDed: '',
      gaugeDedVal: '',
      gaugeLoss: 'Share of gains offset by losses',
      gaugeLossVal: '{p}% · −{l} of +{g}',
      noticeLoss: 'Net capital loss of <b>{loss}</b>. Capital losses offset gains; up to <b>$3,000</b> of excess loss can offset ordinary income per year and the rest carries forward. Watch the 30-day wash-sale rule when buying back.',
      noticeNoTax: 'No positive net gain — estimated federal and state tax is <b>$0</b>. Enter gains and losses from all your 2026 trades to see the net position.',
      noticeTax: 'Net gain <b>{net}</b> is taxed at <b>{rate}%</b> combined (federal {fed}% + state {st}%{niit}). Short-term gains use ordinary rates; holding more than one year can cut the federal rate to 0–20%.',
      cmpTitle1: 'Current: {hold} @ {rate}%',
      cmpReal1: 'After-tax profit {v}',
      cmpRowTaxable: 'Taxable gain',
      cmpRowNet: 'Net capital gain',
      cmpRowRate: 'Combined rate',
      cmpRowTax: 'Estimated tax',
      cmpRowSaving: 'Tax difference',
      cmpRowGain: 'Gains only',
      cmpRowExtra: 'Harvested loss',
      cmpTitle2: '{other} instead @ {rate}%',
      cmpTitle3: 'Without netting (gains only)',
      cmpTitle4: 'After harvesting {extra} loss',
      cmpTitle4None: 'After harvesting a loss',
      cmpNone: 'None',
      cmpExtraNone: 'Enter a loss to harvest to see the tax saved',
      cmpNote: 'Netting saves <b>{net}</b> in tax. Adding a harvested loss of <b>{extra}</b> would save another <b>{extraSave}</b>.',
      cmpNoteNoExtra: 'Netting is saving you <b>{net}</b> in tax. Enter a loss you plan to harvest to see the additional tax saved.',
      tableHeadGain: 'Net capital gain',
      tableHeadTaxST: 'Short-term {v}%',
      tableHeadTaxLT: 'Long-term {v}%',
      tableHeadDiff: 'Long-term advantage',
      tableNow: 'Now',
      tableNote: 'Estimated tax at your selected federal rates plus {st}% state{niit}. Gain levels are reference points; your current net gain is highlighted. Brackets and state rules vary — confirm with the IRS and your state.',
      sumTitle: 'US Stock Capital Gains Tax Calculator',
      sumProceeds: 'Total sale proceeds',
      sumCost: 'Total cost basis',
      sumFees: 'Total fees',
      sumGains: 'Gains total',
      sumLosses: 'Losses total',
      sumNet: 'Net capital gain',
      sumTaxable: 'Taxable gain',
      sumTax: 'Estimated tax owed',
      sumAfter: 'After-tax profit',
      sumEff: 'Effective tax rate',
      sumExtra: 'Tax saved by harvesting',
      sumFx: 'FX rate',
      copied: 'Result copied.',
      linkCopied: 'Share link copied.',
      copyFail: 'Copy failed.',
      resetDone: 'Reset to the default example.',
      shareTail: 'Share link'
    },
    ja: {
      rowLabel: '銘柄 {n}',
      rowAriaName: '{n}番目の銘柄名（任意）',
      namePh: '銘柄名（任意）',
      buyAmt: '買付金額 (USD)',
      sellAmt: '売却金額 (USD)',
      fee: '手数料 (USD)',
      buyRate: '買付為替',
      sellRate: '売却為替',
      buyPrice: '買付単価 (USD)',
      sellPrice: '売却単価 (USD)',
      qty: '数量 (株)',
      rowDel: '{n}番目の銘柄を削除',
      addRow: '+ 銘柄を追加',
      maxRows: '銘柄は最大20件まで入力できます。',
      fxDefault: '基準為替',
      rowResultLabel: '譲渡損益',
      rowResultEmpty: '金額を入力すると譲渡損益が計算されます',
      rowResultLoss: '譲渡損失',
      resTitle: '譲渡所得税の目安',
      badgeNetting: '損益通算',
      badgeRate: '税率 20.315%',
      caption: '譲渡益 <b>{net}</b> × <b>20.315%</b>（所得税15%＋復興特別所得税0.315%＋住民税5%）',
      captionLoss: '損益通算の結果、譲渡損失 <b>{loss}</b> — 税金はかかりません。',
      captionZero: '金額を入力すると税額の目安を計算します。',
      captionFlat: '損益通算後の譲渡益が0円のため、税金はかかりません。',
      noticeFlat: '利益と損失がちょうど相殺され、損益通算後の譲渡益は0円です。税額の目安は0円です。',
      noticeZero: 'まだ取引が入力されていません。銘柄ごとの買付・売却金額（または単価×数量）を入力すると、損益通算と譲渡所得税20.315%の目安を計算します。',
      statProceeds: '売却代金合計（円換算）',
      statProceedsSub: '取得価額 {cost}・手数料 {fee}',
      statNet: '損益通算後の譲渡益',
      statNetSub: '利益 +{g}・損失 −{l}',
      statNetSubLoss: '利益 +{g}・損失 −{l}（譲渡損失）',
      statTaxable: '課税対象の譲渡益',
      statTaxableSub: '控除なし（上場株式等の譲渡所得）',
      statTaxableSubZero: '譲渡益がありません',
      statTax: '譲渡所得税の目安',
      statTaxSub: '所得税等 15.315% {i}・住民税 5% {r}',
      statAfter: '税引後の手取り',
      statAfterSub: '譲渡益 − 税金',
      statAfterSubLoss: '税金なし・損失のまま',
      statEff: '実効税率',
      statEffSub: '税金 ÷ 譲渡益',
      gaugeDed: '',
      gaugeDedVal: '',
      gaugeLoss: '利益と相殺した損失の割合',
      gaugeLossVal: '{p}% · 損失 −{l} / 利益 +{g}',
      noticeLoss: '損益通算の結果は譲渡損失 <b>{loss}</b>です。上場株式等の譲渡損失は、確定申告をすると最長3年間繰り越して翌年以降の譲渡益と相殺できます。',
      noticeNoTax: '譲渡益がありません。税金は <b>0円</b>です。損失を確定申告すれば、翌年以降3年間繰り越せます。',
      noticeTax: '譲渡益 <b>{net}</b> に <b>20.315%</b>（所得税15%＋復興特別所得税0.315%＋住民税5%）を適用しました。NISAならこの税額が <b>0円</b>になります。',
      cmpTitle1: '特定口座・申告分離課税 20.315%',
      cmpReal1: '税引後の手取り {v}',
      cmpRowTaxable: '課税対象の譲渡益',
      cmpRowNet: '損益通算後の譲渡益',
      cmpRowRate: '適用税率',
      cmpRowTax: '税額の目安',
      cmpRowSaving: '節税額',
      cmpRowGain: '利益のみ合算',
      cmpRowExtra: '追加損失',
      cmpTitle2: 'NISA（非課税）',
      cmpTitle3: '損益通算なし（利益のみ課税）',
      cmpTitle4: '追加の損失確定後',
      cmpNone: 'なし',
      cmpExtraNone: '追加の損失を入力すると節税額を計算します',
      cmpNote: '損益通算で <b>{net}</b>、追加の損失確定で <b>{extraSave}</b> の節税になります。NISAなら <b>{nisa}</b> が非課税になります。',
      cmpNoteNoExtra: '損益通算で <b>{net}</b> の節税になっています。追加で確定する損失を入力すると節税額を計算します。NISAなら <b>{nisa}</b> が非課税です。',
      tableHeadGain: '譲渡益',
      tableHeadTaxJP: '特定口座 20.315%',
      tableHeadTaxNisa: 'NISA 0%',
      tableHeadDiff: 'NISAとの差',
      tableNow: '現在',
      tableNote: '損益通算後の譲渡益を基準にした目安です。特定口座（源泉徴収あり）は売却時に源泉徴収され、確定申告は原則不要です。実際の税額は口座区分・為替・手数料により異なります。',
      sumTitle: '米国株 譲渡所得税・損益通算 計算ツール',
      sumProceeds: '売却代金合計（円換算）',
      sumCost: '取得価額合計（円換算）',
      sumFees: '手数料合計（円換算）',
      sumGains: '利益の合計',
      sumLosses: '損失の合計',
      sumNet: '損益通算後の譲渡益',
      sumTaxable: '課税対象の譲渡益',
      sumTax: '譲渡所得税の目安（20.315%）',
      sumAfter: '税引後の手取り',
      sumEff: '実効税率',
      sumExtra: '追加損失確定による節税額',
      sumFx: '適用為替レート',
      copied: '結果をコピーしました。',
      linkCopied: '共有リンクをコピーしました。',
      copyFail: 'コピーに失敗しました。',
      resetDone: '初期例にリセットしました。',
      shareTail: '共有リンク'
    }
  }[lang];

  /* ---------- formatting helpers ---------- */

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
    if (a >= 1000000) return sign + fmtNum(a / 10000, 1) + '万円';
    if (a >= 10000) return sign + fmtNum(a / 10000, 0) + '万円';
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

  /* ---------- core calculation ---------- */

  function readRow(r) {
    var q = Math.max(0, num(r.qty));
    var buyAmt, sellAmt;
    if (state.mode === 'price') {
      buyAmt = Math.max(0, num(r.buyPrice)) * q;
      sellAmt = Math.max(0, num(r.sellPrice)) * q;
    } else {
      buyAmt = Math.max(0, num(r.buyAmt));
      sellAmt = Math.max(0, num(r.sellAmt));
    }
    var fee = Math.max(0, num(r.fee));
    var fxDefault = Math.max(0, num(state.fx));
    var buyRate = HAS_FX ? (num(r.buyRate) > 0 ? num(r.buyRate) : fxDefault) : 1;
    var sellRate = HAS_FX ? (num(r.sellRate) > 0 ? num(r.sellRate) : fxDefault) : 1;
    var cost = buyAmt * buyRate;
    var proceeds = sellAmt * sellRate;
    var feeCost = fee * sellRate;
    var profit = proceeds - cost - feeCost;
    var has = (state.mode === 'price')
      ? (q > 0 && (num(r.buyPrice) > 0 || num(r.sellPrice) > 0))
      : (buyAmt > 0 || sellAmt > 0);
    return {
      name: r.name || '', buyAmt: buyAmt, sellAmt: sellAmt, fee: fee,
      buyRate: buyRate, sellRate: sellRate, cost: cost, proceeds: proceeds,
      feeCost: feeCost, profit: profit, has: has
    };
  }

  function compute() {
    var fx = HAS_FX ? Math.max(0, num(state.fx)) : 1;
    var rows = [];
    var proceeds = 0, cost = 0, fees = 0, gains = 0, losses = 0, netGain = 0, active = 0;
    state.rows.forEach(function (r) {
      var rr = readRow(r);
      if (rr.has) {
        active++;
        if (rr.profit > 0) gains += rr.profit;
        else if (rr.profit < 0) losses += rr.profit;
        proceeds += rr.proceeds;
        cost += rr.cost;
        fees += rr.feeCost;
        netGain += rr.profit;
      }
      rows.push(rr);
    });

    var c = {
      fx: fx, rows: rows, active: active, proceeds: proceeds, cost: cost, fees: fees,
      gains: gains, losses: losses, netGain: netGain,
      extra: Math.max(0, num(state.extraLoss))
    };
    var extra = c.extra;
    var taxable, tax;

    if (MODE === 'kr') {
      var ded = Math.max(0, num(state.deduction));
      /* National 20% and local 2% are each rounded to the won, then added —
         the same rule for the headline tax and every comparison scenario. */
      var krTax = function (base) {
        var b = Math.max(0, base);
        return Math.round(b * KR_NAT) + Math.round(b * KR_LOC);
      };
      taxable = Math.max(0, netGain - ded);
      var nat = Math.round(taxable * KR_NAT);
      var loc = Math.round(taxable * KR_LOC);
      tax = nat + loc;
      var taxNoNet = krTax(gains - ded);
      var taxNoDed = krTax(netGain);
      var taxAfter = krTax(netGain - ded - extra);
      c.ded = ded;
      c.nat = nat; c.loc = loc; c.tax = tax;
      c.taxNoNet = taxNoNet; c.taxNoDed = taxNoDed; c.taxAfter = taxAfter;
      c.savedNet = Math.max(0, taxNoNet - tax);
      c.savedDed = Math.max(0, taxNoDed - tax);
      c.savedExtra = Math.max(0, tax - taxAfter);
      c.afterTax = netGain - tax;
      c.effRate = netGain > 0 ? tax / netGain * 100 : 0;
      c.dedRemaining = Math.max(0, ded - Math.max(0, netGain));
      c.dedUsedPct = ded > 0 ? Math.max(0, netGain) / ded * 100 : 0;
      c.dedOver = ded > 0 && netGain > ded;
      c.rateLabel = '22';
      c.marginal = KR_RATE;
    } else if (MODE === 'us') {
      var sr = clamp(num(state.stateRate), 0, 20);
      var niit = state.niit ? 3.8 : 0;
      var fed = clamp(num(state.fedRate), 0, 50);
      var lt = clamp(num(state.ltBracket), 0, 50);
      var curFed = state.holding === 'long' ? lt : fed;
      var totalRate = curFed + sr + niit;
      var stRate = fed + sr + niit;
      var ltRate = lt + sr + niit;
      taxable = Math.max(0, netGain);
      /* Round each component (federal / state / NIIT) and add them, so the
         headline tax always equals the breakdown shown under it. */
      var usTax = function (base, fedRate) {
        var b = Math.max(0, base);
        return Math.round(b * fedRate / 100) + Math.round(b * sr / 100) + Math.round(b * niit / 100);
      };
      tax = usTax(taxable, curFed);
      c.stateRate = sr; c.niitRate = niit; c.fedRate = curFed;
      c.curRate = curFed; c.totalRate = totalRate;
      c.stRate = stRate; c.ltRate = ltRate;
      c.taxFed = Math.round(taxable * curFed / 100);
      c.taxState = Math.round(taxable * sr / 100);
      c.taxNiit = Math.round(taxable * niit / 100);
      c.taxST = usTax(taxable, fed);
      c.taxLT = usTax(taxable, lt);
      c.tax = tax;
      c.otherRate = state.holding === 'long' ? stRate : ltRate;
      c.otherTax = state.holding === 'long' ? c.taxST : c.taxLT;
      c.taxNoNet = usTax(gains, curFed);
      c.taxAfter = usTax(netGain - extra, curFed);
      c.savedNet = Math.max(0, c.taxNoNet - tax);
      c.savedExtra = Math.max(0, tax - c.taxAfter);
      c.afterTax = netGain - tax;
      c.effRate = netGain > 0 ? tax / netGain * 100 : 0;
      c.rateLabel = fmtRate(totalRate);
      c.marginal = totalRate / 100;
    } else {
      taxable = Math.max(0, netGain);
      tax = Math.floor(taxable * JP_RATE);
      var incTax = Math.floor(taxable * JP_INC);
      c.tax = tax;
      c.incTax = incTax;
      c.resTax = tax - incTax;
      c.taxNoNet = Math.floor(Math.max(0, gains) * JP_RATE);
      c.taxAfter = Math.floor(Math.max(0, netGain - extra) * JP_RATE);
      c.savedNet = Math.max(0, c.taxNoNet - tax);
      c.savedExtra = Math.max(0, tax - c.taxAfter);
      c.afterTax = netGain - tax;
      c.effRate = netGain > 0 ? tax / netGain * 100 : 0;
      c.nisaSave = tax;
      c.rateLabel = '20.315';
      c.marginal = JP_RATE;
    }

    c.taxable = taxable;
    c.lossOffsetPct = gains > 0 ? clamp(-losses / gains * 100, 0, 100) : 0;
    c.taxSavingMax = tax;
    return c;
  }

  /* ---------- rendering ---------- */

  function renderSummary(c) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var html = '';

    html += '<div class="result-head"><span class="result-title">' + esc(T.resTitle) + '</span><span class="badges">';
    html += '<span class="badge">' + esc(T.badgeNetting) + '</span>';
    if (MODE === 'kr') {
      html += '<span class="badge">' + esc(tf(T.badgeDed, { v: fmtShort(c.ded) })) + '</span>';
      html += '<span class="badge">' + esc(T.badgeRate) + '</span>';
    } else if (MODE === 'us') {
      html += '<span class="badge">' + esc(state.holding === 'long' ? T.badgeLong : T.badgeShort) + '</span>';
      html += '<span class="badge">' + esc(tf(T.badgeRate, { v: fmtRate(c.totalRate) })) + '</span>';
    } else {
      html += '<span class="badge">' + esc(T.badgeRate) + '</span>';
    }
    html += '</span></div>';

    html += '<div class="result-total">' + money(c.tax) + '</div>';

    if (c.active === 0) {
      html += '<p class="result-caption">' + esc(T.captionZero) + '</p>';
    } else if (c.netGain === 0) {
      html += '<p class="result-caption">' + esc(T.captionFlat) + '</p>';
    } else if (c.netGain < 0) {
      html += '<p class="result-caption">' + tf(T.captionLoss, { loss: esc(fmtCompact(c.losses)) }) + '</p>';
    } else if (MODE === 'kr') {
      html += '<p class="result-caption">' + tf(T.caption, {
        net: esc(fmtCompact(c.netGain)),
        ded: esc(fmtCompact(c.ded)),
        taxable: esc(fmtCompact(c.taxable))
      }) + '</p>';
    } else {
      var niitTxt = c.niitRate > 0 ? ' + NIIT ' + fmtRate(c.niitRate) + '%' : '';
      html += '<p class="result-caption">' + tf(T.caption, {
        net: esc(fmtCompact(c.netGain)),
        rate: esc(c.rateLabel),
        fed: esc(fmtRate(c.fedRate)),
        st: esc(fmtRate(c.stateRate)),
        niit: esc(niitTxt)
      }) + '</p>';
    }

    /* stats */
    html += '<dl class="stat-grid">';
    if (MODE === 'kr') {
      html += '<div class="stat"><dt>' + esc(T.statProceeds) + '</dt><dd>' + money(c.proceeds) +
        '<span class="stat-sub">' + tf(T.statProceedsSub, { cost: esc(fmtExact(c.cost)), fee: esc(fmtExact(c.fees)) }) + '</span></dd></div>';
      var netCls = c.netGain < 0 ? ' class="loss-txt"' : '';
      var netSub = c.netGain < 0 ? T.statNetSubLoss : T.statNetSub;
      html += '<div class="stat"><dt>' + esc(T.statNet) + '</dt><dd' + netCls + '>' + money(c.netGain) +
        '<span class="stat-sub">' + tf(netSub, { g: esc(fmtCompact(c.gains)), l: esc(fmtCompact(Math.abs(c.losses))) }) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statTaxable) + '</dt><dd>' + money(c.taxable) +
        '<span class="stat-sub">' + esc(c.taxable > 0 ? T.statTaxableSub : T.statTaxableSubZero) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statTax) + '</dt><dd class="' + (c.tax > 0 ? 'loss-txt' : '') + '">' + money(c.tax) +
        '<span class="stat-sub">' + tf(T.statTaxSub, { n: esc(fmtExact(c.nat)), l: esc(fmtExact(c.loc)) }) + '</span></dd></div>';
      var afterCls = c.afterTax < 0 ? 'loss-txt' : 'profit-txt';
      html += '<div class="stat"><dt>' + esc(T.statAfter) + '</dt><dd class="' + afterCls + '">' + money(c.afterTax) +
        '<span class="stat-sub">' + esc(c.netGain > 0 ? T.statAfterSub : T.statAfterSubLoss) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statEff) + '</dt><dd>' + fmtNum(c.effRate, 2) + '%' +
        '<span class="stat-sub">' + esc(T.statEffSub) + '</span></dd></div>';
    } else if (MODE === 'us') {
      html += '<div class="stat"><dt>' + esc(T.statProceeds) + '</dt><dd>' + money(c.proceeds) +
        '<span class="stat-sub">' + tf(T.statProceedsSub, { cost: esc(fmtExact(c.cost)), fee: esc(fmtExact(c.fees)) }) + '</span></dd></div>';
      var netCls2 = c.netGain < 0 ? ' class="loss-txt"' : '';
      var netSub2 = c.netGain < 0 ? T.statNetSubLoss : T.statNetSub;
      html += '<div class="stat"><dt>' + esc(T.statNet) + '</dt><dd' + netCls2 + '>' + money(c.netGain) +
        '<span class="stat-sub">' + tf(netSub2, { g: esc(fmtCompact(c.gains)), l: esc(fmtCompact(Math.abs(c.losses))) }) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statTaxable) + '</dt><dd>' + money(c.taxable) +
        '<span class="stat-sub">' + esc(c.taxable > 0 ? T.statTaxableSub : T.statTaxableSubZero) + '</span></dd></div>';
      var niitSub = c.taxNiit > 0 ? ' + NIIT ' + esc(fmtExact(c.taxNiit)) : '';
      html += '<div class="stat"><dt>' + esc(T.statTax) + '</dt><dd class="' + (c.tax > 0 ? 'loss-txt' : '') + '">' + money(c.tax) +
        '<span class="stat-sub">' + tf(T.statTaxSub, { f: esc(fmtExact(c.taxFed)), s: esc(fmtExact(c.taxState)), niit: niitSub }) + '</span></dd></div>';
      var afterCls2 = c.afterTax < 0 ? 'loss-txt' : 'profit-txt';
      html += '<div class="stat"><dt>' + esc(T.statAfter) + '</dt><dd class="' + afterCls2 + '">' + money(c.afterTax) +
        '<span class="stat-sub">' + esc(c.netGain > 0 ? T.statAfterSub : T.statAfterSubLoss) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statEff) + '</dt><dd>' + fmtNum(c.effRate, 2) + '%' +
        '<span class="stat-sub">' + esc(T.statEffSub) + '</span></dd></div>';
    } else {
      html += '<div class="stat"><dt>' + esc(T.statProceeds) + '</dt><dd>' + money(c.proceeds) +
        '<span class="stat-sub">' + tf(T.statProceedsSub, { cost: esc(fmtExact(c.cost)), fee: esc(fmtExact(c.fees)) }) + '</span></dd></div>';
      var netCls3 = c.netGain < 0 ? ' class="loss-txt"' : '';
      var netSub3 = c.netGain < 0 ? T.statNetSubLoss : T.statNetSub;
      html += '<div class="stat"><dt>' + esc(T.statNet) + '</dt><dd' + netCls3 + '>' + money(c.netGain) +
        '<span class="stat-sub">' + tf(netSub3, { g: esc(fmtCompact(c.gains)), l: esc(fmtCompact(Math.abs(c.losses))) }) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statTaxable) + '</dt><dd>' + money(c.taxable) +
        '<span class="stat-sub">' + esc(c.taxable > 0 ? T.statTaxableSub : T.statTaxableSubZero) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statTax) + '</dt><dd class="' + (c.tax > 0 ? 'loss-txt' : '') + '">' + money(c.tax) +
        '<span class="stat-sub">' + tf(T.statTaxSub, { i: esc(fmtExact(c.incTax)), r: esc(fmtExact(c.resTax)) }) + '</span></dd></div>';
      var afterCls3 = c.afterTax < 0 ? 'loss-txt' : 'profit-txt';
      html += '<div class="stat"><dt>' + esc(T.statAfter) + '</dt><dd class="' + afterCls3 + '">' + money(c.afterTax) +
        '<span class="stat-sub">' + esc(c.netGain > 0 ? T.statAfterSub : T.statAfterSubLoss) + '</span></dd></div>';
      html += '<div class="stat"><dt>' + esc(T.statEff) + '</dt><dd>' + fmtNum(c.effRate, 2) + '%' +
        '<span class="stat-sub">' + esc(T.statEffSub) + '</span></dd></div>';
    }
    html += '</dl>';

    /* gauges */
    html += '<div class="gauge">';
    if (MODE === 'kr') {
      var dedW = clamp(c.dedUsedPct, 0, 100);
      html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeDed) + '</span><span class="gauge-val">' +
        esc(tf(T.gaugeDedVal, { p: fmtNum(dedW, 0), d: fmtCompact(c.ded) }) + (c.dedOver ? ' ' + T.gaugeDedOver : '')) + '</span></div>';
      html += '<div class="gauge-track"><span class="gauge-fill ' + (c.dedUsedPct >= 100 ? 'gauge-profit' : 'gauge-avg') +
        '" style="width:' + dedW.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    }
    var lossW = clamp(c.lossOffsetPct, 0, 100);
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeLoss) + '</span><span class="gauge-val">' +
      esc(tf(T.gaugeLossVal, { p: fmtNum(c.lossOffsetPct, 0), l: fmtCompact(Math.abs(c.losses)), g: fmtCompact(c.gains) })) + '</span></div>';
    html += '<div class="gauge-track"><span class="gauge-fill gauge-loss" style="width:' + lossW.toFixed(1) + '%"></span></div></div>';
    html += '</div>';

    /* notice */
    if (c.active === 0) {
      html += '<div class="notice notice-info">' + esc(T.noticeZero) + '</div>';
    } else if (c.netGain === 0) {
      html += '<div class="notice notice-ok">' + esc(T.noticeFlat) + '</div>';
    } else if (c.netGain < 0) {
      html += '<div class="notice notice-warn">' + tf(T.noticeLoss, { loss: esc(fmtCompact(Math.abs(c.netGain))) }) + '</div>';
    } else if (MODE === 'kr' && c.taxable <= 0) {
      html += '<div class="notice notice-ok">' + tf(T.noticeNoTax, {
        net: esc(fmtCompact(c.netGain)), ded: esc(fmtCompact(c.ded)), rem: esc(fmtCompact(c.dedRemaining))
      }) + '</div>';
    } else if (MODE === 'kr') {
      html += '<div class="notice notice-info">' + tf(T.noticeTax, {
        net: esc(fmtCompact(c.netGain)), ded: esc(fmtCompact(c.ded)), taxable: esc(fmtCompact(c.taxable)),
        maxSave: esc(fmtCompact(c.taxSavingMax))
      }) + '</div>';
    } else if (MODE === 'us') {
      var nTxt = c.niitRate > 0 ? ' + NIIT ' + fmtRate(c.niitRate) + '%' : '';
      html += '<div class="notice notice-info">' + tf(T.noticeTax, {
        net: esc(fmtCompact(c.netGain)), rate: esc(c.rateLabel),
        fed: esc(fmtRate(c.fedRate)), st: esc(fmtRate(c.stateRate)), niit: esc(nTxt)
      }) + '</div>';
    } else {
      html += '<div class="notice notice-info">' + tf(T.noticeTax, {
        net: esc(fmtCompact(c.netGain))
      }) + '</div>';
    }
    body.innerHTML = html;
  }

  function cmpCard(tag, total, real, rows, isCur, realMuted) {
    var h = '<div class="compare-card is-static' + (isCur ? ' is-current' : '') + '">';
    h += '<span class="compare-years">' + esc(tag) + '</span>';
    h += '<strong class="compare-total">' + money(total) + '</strong>';
    if (real) h += '<span class="compare-real"' + (realMuted ? ' style="color:var(--text-2);font-weight:600;"' : '') + '>' + real + '</span>';
    h += '<div class="compare-rows">';
    rows.forEach(function (r) {
      h += '<div class="compare-row"><span class="ck">' + esc(r[0]) + '</span><span class="cv' + (r[2] ? ' ' + r[2] : '') + '">' + r[1] + '</span></div>';
    });
    h += '</div></div>';
    return h;
  }

  function renderCompare(c) {
    var wrap = document.getElementById('compare-body');
    if (!wrap) return;
    var html = '<div class="compare-grid">';
    var plus = function (v) { return '<span class="' + (v > 0 ? 'profit-txt' : '') + '">' + (v > 0 ? '+' : '') + esc(fmtExact(v)) + '</span>'; };

    if (MODE === 'kr') {
      html += cmpCard(T.cmpTitle1, c.tax, esc(tf(T.cmpReal1, { v: fmtShort(c.afterTax) })), [
        [T.cmpRowNet, esc(fmtShort(c.netGain))],
        [T.cmpRowTaxable, esc(fmtShort(c.taxable))],
        [T.cmpRowRate, '22%']
      ], true);
      html += cmpCard(T.cmpTitle2, c.taxNoNet, '', [
        [T.cmpRowGain, esc(fmtShort(c.gains))],
        [T.cmpRowTax, esc(fmtShort(c.taxNoNet))],
        [T.cmpRowSaving, plus(c.savedNet), 'profit-txt']
      ], false);
      html += cmpCard(T.cmpTitle3, c.taxNoDed, '', [
        [T.cmpRowNet, esc(fmtShort(c.netGain))],
        [T.cmpRowTax, esc(fmtShort(c.taxNoDed))],
        [T.cmpRowSaving, plus(c.savedDed), 'profit-txt']
      ], false);
      html += cmpCard(T.cmpTitle4, c.taxAfter, c.extra > 0 ? '' : esc(T.cmpExtraNone), [
        [T.cmpRowExtra, c.extra > 0 ? '−' + esc(fmtShort(c.extra)) : esc(T.cmpNone)],
        [T.cmpRowTax, esc(fmtShort(c.taxAfter))],
        [T.cmpRowSaving, plus(c.savedExtra), 'profit-txt']
      ], false, c.extra <= 0);
      html += '</div>';
      if (c.extra > 0) {
        html += '<p class="compare-note">' + tf(T.cmpNote, {
          net: esc(fmtCompact(c.savedNet)), ded: esc(fmtCompact(c.savedDed)),
          extra: esc(fmtCompact(c.extra)), extraSave: esc(fmtCompact(c.savedExtra))
        }) + '</p>';
      } else {
        html += '<p class="compare-note">' + tf(T.cmpNoteNoExtra, {
          net: esc(fmtCompact(c.savedNet)), ded: esc(fmtCompact(c.savedDed))
        }) + '</p>';
      }
    } else if (MODE === 'us') {
      var curHold = state.holding === 'long' ? T.badgeLong : T.badgeShort;
      var othHold = state.holding === 'long' ? T.badgeShort : T.badgeLong;
      var diff = c.tax - c.otherTax; /* positive: the alternative is cheaper (tax saved) */
      html += cmpCard(tf(T.cmpTitle1, { hold: curHold, rate: fmtRate(c.totalRate) }), c.tax, esc(tf(T.cmpReal1, { v: fmtExact(c.afterTax) })), [
        [T.cmpRowNet, esc(fmtShort(c.netGain))],
        [T.cmpRowRate, esc(fmtRate(c.totalRate)) + '%'],
        [T.cmpRowTax, esc(fmtShort(c.tax))]
      ], true);
      html += cmpCard(tf(T.cmpTitle2, { other: othHold, rate: fmtRate(c.otherRate) }), c.otherTax, '', [
        [T.cmpRowRate, esc(fmtRate(c.otherRate)) + '%'],
        [T.cmpRowTax, esc(fmtShort(c.otherTax))],
        [T.cmpRowSaving, diff > 0 ? '+' + esc(fmtExact(diff)) : (diff < 0 ? '−' + esc(fmtExact(-diff)) : esc(T.cmpNone)), diff > 0 ? 'profit-txt' : (diff < 0 ? 'loss-txt' : '')]
      ], false);
      html += cmpCard(T.cmpTitle3, c.taxNoNet, '', [
        [T.cmpRowGain, esc(fmtShort(c.gains))],
        [T.cmpRowTax, esc(fmtShort(c.taxNoNet))],
        [T.cmpRowSaving, plus(c.savedNet), 'profit-txt']
      ], false);
      html += cmpCard(c.extra > 0 ? tf(T.cmpTitle4, { extra: fmtShort(c.extra) }) : T.cmpTitle4None, c.taxAfter, c.extra > 0 ? '' : esc(T.cmpExtraNone), [
        [T.cmpRowExtra, c.extra > 0 ? '−' + esc(fmtShort(c.extra)) : esc(T.cmpNone)],
        [T.cmpRowTax, esc(fmtShort(c.taxAfter))],
        [T.cmpRowSaving, plus(c.savedExtra), 'profit-txt']
      ], false, c.extra <= 0);
      html += '</div>';
      if (c.extra > 0) {
        html += '<p class="compare-note">' + tf(T.cmpNote, {
          net: esc(fmtCompact(c.savedNet)), extra: esc(fmtCompact(c.extra)), extraSave: esc(fmtCompact(c.savedExtra))
        }) + '</p>';
      } else {
        html += '<p class="compare-note">' + tf(T.cmpNoteNoExtra, { net: esc(fmtCompact(c.savedNet)) }) + '</p>';
      }
    } else {
      html += cmpCard(T.cmpTitle1, c.tax, esc(tf(T.cmpReal1, { v: fmtShort(c.afterTax) })), [
        [T.cmpRowNet, esc(fmtShort(c.netGain))],
        [T.cmpRowRate, '20.315%'],
        [T.cmpRowTax, esc(fmtShort(c.tax))]
      ], true);
      html += cmpCard(T.cmpTitle2, 0, '', [
        [T.cmpRowRate, '0%'],
        [T.cmpRowTax, '0円'],
        [T.cmpRowSaving, plus(c.nisaSave), 'profit-txt']
      ], false);
      html += cmpCard(T.cmpTitle3, c.taxNoNet, '', [
        [T.cmpRowGain, esc(fmtShort(c.gains))],
        [T.cmpRowTax, esc(fmtShort(c.taxNoNet))],
        [T.cmpRowSaving, plus(c.savedNet), 'profit-txt']
      ], false);
      html += cmpCard(T.cmpTitle4, c.taxAfter, c.extra > 0 ? '' : esc(T.cmpExtraNone), [
        [T.cmpRowExtra, c.extra > 0 ? '−' + esc(fmtShort(c.extra)) : esc(T.cmpNone)],
        [T.cmpRowTax, esc(fmtShort(c.taxAfter))],
        [T.cmpRowSaving, plus(c.savedExtra), 'profit-txt']
      ], false, c.extra <= 0);
      html += '</div>';
      if (c.extra > 0) {
        html += '<p class="compare-note">' + tf(T.cmpNote, {
          net: esc(fmtCompact(c.savedNet)), extraSave: esc(fmtCompact(c.savedExtra)), nisa: esc(fmtCompact(c.nisaSave))
        }) + '</p>';
      } else {
        html += '<p class="compare-note">' + tf(T.cmpNoteNoExtra, {
          net: esc(fmtCompact(c.savedNet)), nisa: esc(fmtCompact(c.nisaSave))
        }) + '</p>';
      }
    }
    wrap.innerHTML = html;
  }

  function renderTable(c) {
    var wrap = document.getElementById('tax-table-wrap');
    if (!wrap) return;

    var levels;
    if (CUR === 'KRW') levels = [0, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
    else if (CUR === 'JPY') levels = [0, 100000, 300000, 500000, 1000000, 3000000, 5000000, 10000000];
    else levels = [0, 1000, 5000, 10000, 25000, 50000, 100000, 250000];

    var cur = c.netGain > 0 ? c.netGain : 0;
    var found = false;
    for (var i = 0; i < levels.length; i++) {
      if (Math.abs(levels[i] - cur) <= Math.max(1, Math.abs(cur) * 0.005)) { found = true; break; }
    }
    var rows = levels.slice();
    if (!found) rows.push(cur);
    rows.sort(function (a, b) { return a - b; });

    var html = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>';
    if (MODE === 'kr') {
      html += '<th>' + esc(T.tableHeadGain) + '</th><th>' + esc(T.tableHeadTaxable) + '</th><th>' + esc(T.tableHeadTax) + '</th><th>' + esc(T.tableHeadAfter) + '</th><th>' + esc(T.tableHeadEff) + '</th>';
    } else if (MODE === 'us') {
      html += '<th>' + esc(T.tableHeadGain) + '</th><th>' + esc(tf(T.tableHeadTaxST, { v: fmtRate(c.stRate) })) + '</th><th>' + esc(tf(T.tableHeadTaxLT, { v: fmtRate(c.ltRate) })) + '</th><th>' + esc(T.tableHeadDiff) + '</th>';
    } else {
      html += '<th>' + esc(T.tableHeadGain) + '</th><th>' + esc(T.tableHeadTaxJP) + '</th><th>' + esc(T.tableHeadTaxNisa) + '</th><th>' + esc(T.tableHeadDiff) + '</th>';
    }
    html += '</tr></thead><tbody>';

    rows.forEach(function (g) {
      var isCur = Math.abs(g - cur) <= Math.max(1, Math.abs(cur) * 0.001) && (cur > 0 || g === 0);
      if (cur === 0 && g !== 0) isCur = false;
      html += '<tr' + (isCur ? ' class="is-current"' : '') + '><th>' + esc(fmtShort(g));
      if (isCur) html += '<span class="cell-badge">' + esc(T.tableNow) + '</span>';
      html += '</th>';

      if (MODE === 'kr') {
        var taxable = Math.max(0, g - c.ded);
        var nat = Math.round(taxable * KR_NAT);
        var loc = Math.round(taxable * KR_LOC);
        var tax = nat + loc;
        var eff = g > 0 ? tax / g * 100 : 0;
        html += '<td>' + esc(fmtShort(taxable)) + '</td>';
        html += '<td title="' + esc(fmtExact(tax)) + '">' + esc(fmtShort(tax)) + '</td>';
        html += '<td>' + esc(fmtShort(g - tax)) + '</td>';
        html += '<td>' + fmtNum(eff, 1) + '%</td>';
      } else if (MODE === 'us') {
        var st = Math.round(g * c.stRate / 100);
        var lt = Math.round(g * c.ltRate / 100);
        var adv = st - lt;
        html += '<td title="' + esc(fmtExact(st)) + '">' + esc(fmtShort(st)) + '</td>';
        html += '<td title="' + esc(fmtExact(lt)) + '">' + esc(fmtShort(lt)) + '</td>';
        html += '<td class="' + (adv > 0 ? 'profit-txt' : '') + '">' + (adv > 0 ? '+' : '') + esc(fmtShort(adv)) + '</td>';
      } else {
        var jpTax = Math.floor(g * JP_RATE);
        html += '<td title="' + esc(fmtExact(jpTax)) + '">' + esc(fmtShort(jpTax)) + '</td>';
        html += '<td>0円</td>';
        html += '<td class="profit-txt">+' + esc(fmtShort(jpTax)) + '</td>';
      }
      html += '</tr>';
    });
    html += '</tbody></table></div>';

    if (MODE === 'kr') {
      html += '<p class="field-help">' + tf(T.tableNote, { ded: esc(fmtShort(c.ded)) }) + '</p>';
    } else if (MODE === 'us') {
      var nTxt = c.niitRate > 0 ? ' + NIIT ' + fmtRate(c.niitRate) + '%' : '';
      html += '<p class="field-help">' + tf(T.tableNote, { st: fmtRate(c.stateRate), niit: esc(nTxt) }) + '</p>';
    } else {
      html += '<p class="field-help">' + esc(T.tableNote) + '</p>';
    }
    wrap.innerHTML = html;
  }

  function updateRowResults(c) {
    var wrap = document.getElementById('trade-rows');
    if (!wrap) return;
    var nodes = wrap.querySelectorAll('.trade-row');
    for (var i = 0; i < nodes.length; i++) {
      var idx = parseInt(nodes[i].getAttribute('data-i'), 10);
      var rr = c.rows[idx];
      var el = nodes[i].querySelector('.trade-result');
      if (!el || !rr) continue;
      el.classList.remove('is-loss', 'is-empty');
      if (!rr.has) {
        el.classList.add('is-empty');
        el.textContent = T.rowResultEmpty;
      } else {
        var sign = rr.profit >= 0 ? '+' : '−';
        el.textContent = (rr.profit >= 0 ? T.rowResultLabel : T.rowResultLoss) + ' ' + sign + fmtExact(Math.abs(rr.profit)) +
          (HAS_FX && rr.name ? ' · ' + rr.name : '');
        if (rr.profit < 0) el.classList.add('is-loss');
      }
    }
  }

  function render() {
    calcCache = compute();
    renderSummary(calcCache);
    renderCompare(calcCache);
    renderTable(calcCache);
    updateRowResults(calcCache);
    updatePlaceholders();
    saveState();
    updateUrl();
  }

  var calcCache = null;

  /* ---------- trade rows ---------- */

  function cellHTML(cls, label, inputCls, value, ph, unit) {
    return '<label class="trade-cell' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span>' +
      '<span class="input-unit"><input class="' + inputCls + '" type="number" min="0" step="any" inputmode="decimal" autocomplete="off" value="' +
      esc(value) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>' +
      (unit ? '<span class="unit">' + esc(unit) + '</span>' : '') + '</span></label>';
  }

  function rebuildRows() {
    var wrap = document.getElementById('trade-rows');
    if (!wrap) return;
    var html = '';
    var fxPh = HAS_FX ? fmtNum(Math.max(0, num(state.fx)), 0) : '';
    state.rows.forEach(function (r, i) {
      html += '<div class="buy-row trade-row" data-i="' + i + '">';
      html += '<div class="buy-row-head"><span class="row-num">' + esc(tf(T.rowLabel, { n: i + 1 })) + '</span>';
      html += '<input class="trade-name" type="text" maxlength="28" autocomplete="off" placeholder="' + esc(T.namePh) + '" value="' + esc(r.name) + '" aria-label="' + esc(tf(T.rowAriaName, { n: i + 1 })) + '">';
      html += '<button type="button" class="row-del" data-del="' + i + '" aria-label="' + esc(tf(T.rowDel, { n: i + 1 })) + '">×</button></div>';
      html += '<div class="trade-grid">';
      if (state.mode === 'price') {
        html += cellHTML('', T.buyPrice, 'trade-buyprice', r.buyPrice, '0', '');
        html += cellHTML('', T.sellPrice, 'trade-sellprice', r.sellPrice, '0', '');
        html += cellHTML('', T.qty, 'trade-qty', r.qty, '0', '');
      } else {
        html += cellHTML('is-half', T.buyAmt, 'trade-buy', r.buyAmt, '0', '');
        html += cellHTML('is-half', T.sellAmt, 'trade-sell', r.sellAmt, '0', '');
      }
      html += cellHTML('', T.fee, 'trade-fee', r.fee, '0', '');
      if (HAS_FX) {
        html += cellHTML('', T.buyRate, 'trade-buyrate trade-fx-input', r.buyRate, fxPh, '');
        html += cellHTML('', T.sellRate, 'trade-sellrate trade-fx-input', r.sellRate, fxPh, '');
      }
      html += '</div>';
      html += '<span class="trade-result is-empty">' + esc(T.rowResultEmpty) + '</span>';
      html += '</div>';
    });
    wrap.innerHTML = html;
    var addBtn = document.getElementById('btn-add-row');
    if (addBtn) addBtn.disabled = state.rows.length >= MAX_ROWS;
  }

  function updatePlaceholders() {
    var nodes = document.querySelectorAll('.trade-fx-input');
    var ph = HAS_FX ? fmtNum(Math.max(0, num(state.fx)), 0) : '';
    for (var i = 0; i < nodes.length; i++) nodes[i].placeholder = ph;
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
    if (HAS_FX) setInputValue('in-fx', state.fx);
    if (MODE === 'kr') setInputValue('in-deduction', state.deduction);
    if (MODE === 'us') {
      setInputValue('in-staterate', state.stateRate);
      var n = document.getElementById('in-niit');
      if (n) n.checked = !!state.niit;
      var fedChips = document.querySelectorAll('#fed-chips .chip');
      for (var i = 0; i < fedChips.length; i++) {
        fedChips[i].classList.toggle('is-active', Math.abs(parseFloat(fedChips[i].getAttribute('data-fed')) - num(state.fedRate)) < 0.001);
      }
      var ltTabs = document.querySelectorAll('#lt-tabs .tab');
      for (var j = 0; j < ltTabs.length; j++) {
        var on = Math.abs(parseFloat(ltTabs[j].getAttribute('data-lt')) - num(state.ltBracket)) < 0.001;
        ltTabs[j].classList.toggle('is-active', on);
        ltTabs[j].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      var fShort = document.getElementById('field-short');
      var fLong = document.getElementById('field-long');
      if (fShort) fShort.hidden = state.holding === 'long';
      if (fLong) fLong.hidden = state.holding !== 'long';
    }
    setInputValue('in-extraloss', state.extraLoss);
    var radiosMode = document.querySelectorAll('input[name="mode"]');
    for (var a = 0; a < radiosMode.length; a++) radiosMode[a].checked = (radiosMode[a].value === state.mode);
    var radiosHold = document.querySelectorAll('input[name="holding"]');
    for (var b = 0; b < radiosHold.length; b++) radiosHold[b].checked = (radiosHold[b].value === state.holding);
    syncChips('#extra-chips .chip', 'data-extra', num(state.extraLoss));
    if (HAS_FX) syncChips('#fx-chips .chip', 'data-fx', num(state.fx));
    if (MODE === 'kr') syncChips('#ded-chips .chip', 'data-ded', num(state.deduction));
    if (MODE === 'us') syncChips('#state-chips .chip', 'data-state', num(state.stateRate));
  }

  function readInputs() {
    var el;
    if (HAS_FX) { el = document.getElementById('in-fx'); if (el) state.fx = num(el.value); }
    if (MODE === 'kr') { el = document.getElementById('in-deduction'); if (el) state.deduction = num(el.value); }
    if (MODE === 'us') {
      el = document.getElementById('in-staterate'); if (el) state.stateRate = num(el.value);
      el = document.getElementById('in-niit'); if (el) state.niit = !!el.checked;
    }
    el = document.getElementById('in-extraloss'); if (el) state.extraLoss = el.value;
  }

  /* ---------- storage & URL ---------- */

  var urlTimer = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        fx: state.fx, deduction: state.deduction, extraLoss: state.extraLoss, mode: state.mode,
        holding: state.holding, fedRate: state.fedRate, ltBracket: state.ltBracket,
        stateRate: state.stateRate, niit: state.niit, rows: state.rows
      }));
    } catch (e) {}
  }

  function loadStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return false;
      if (o.fx != null) state.fx = Math.max(0, num(o.fx));
      if (o.deduction != null) state.deduction = Math.max(0, num(o.deduction));
      if (o.extraLoss != null) state.extraLoss = String(o.extraLoss);
      if (o.mode === 'amount' || o.mode === 'price') state.mode = o.mode;
      if (o.holding === 'short' || o.holding === 'long') state.holding = o.holding;
      if (o.fedRate != null) state.fedRate = clamp(num(o.fedRate), 0, 50);
      if (o.ltBracket != null) state.ltBracket = clamp(num(o.ltBracket), 0, 50);
      if (o.stateRate != null) state.stateRate = clamp(num(o.stateRate), 0, 20);
      if (o.niit != null) state.niit = !!o.niit;
      if (Array.isArray(o.rows) && o.rows.length) state.rows = o.rows.slice(0, MAX_ROWS).map(normRow);
      return true;
    } catch (e) { return false; }
  }

  function rowToParam(r) {
    return [
      encodeURIComponent(r.name || ''),
      trimNum(num(r.buyAmt)), trimNum(num(r.sellAmt)),
      trimNum(num(r.buyPrice)), trimNum(num(r.sellPrice)), trimNum(num(r.qty)),
      trimNum(num(r.fee)), trimNum(num(r.buyRate)), trimNum(num(r.sellRate))
    ].join(',');
  }

  function stateToParams() {
    var p = [];
    p.push('md=' + state.mode);
    if (HAS_FX) p.push('x=' + trimNum(num(state.fx)));
    if (MODE === 'kr') p.push('d=' + Math.round(num(state.deduction)));
    if (MODE === 'us') {
      p.push('h=' + state.holding);
      p.push('fr=' + trimNum(num(state.fedRate)));
      p.push('lt=' + trimNum(num(state.ltBracket)));
      p.push('st=' + trimNum(num(state.stateRate)));
      if (state.niit) p.push('n=1');
    }
    if (num(state.extraLoss) > 0) p.push('l=' + Math.round(num(state.extraLoss)));
    var rowsParam = state.rows.map(rowToParam).join(';');
    if (rowsParam) p.push('r=' + rowsParam);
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
    if (q.has('md')) {
      var m = (q.get('md') || '').toLowerCase();
      if (m === 'amount' || m === 'price') { state.mode = m; touched = true; }
    }
    if (q.has('x')) { state.fx = clamp(num(q.get('x')), 0, 10000); touched = true; }
    if (q.has('d')) { state.deduction = Math.max(0, num(q.get('d'))); touched = true; }
    if (q.has('h')) {
      var h = (q.get('h') || '').toLowerCase();
      if (h === 'short' || h === 'long') { state.holding = h; touched = true; }
    }
    if (q.has('fr')) { state.fedRate = clamp(num(q.get('fr')), 0, 50); touched = true; }
    if (q.has('lt')) { state.ltBracket = clamp(num(q.get('lt')), 0, 50); touched = true; }
    if (q.has('st')) { state.stateRate = clamp(num(q.get('st')), 0, 20); touched = true; }
    if (q.has('n')) { state.niit = num(q.get('n')) === 1; touched = true; }
    if (q.has('l')) { state.extraLoss = String(Math.max(0, num(q.get('l')))); touched = true; }
    if (q.has('r')) {
      var parts = (q.get('r') || '').split(';');
      var rows = [];
      parts.forEach(function (seg) {
        if (!seg) return;
        var f = seg.split(',');
        if (f.length < 9) return;
        var name = '';
        try { name = decodeURIComponent(f[0]); } catch (e) { name = f[0]; }
        rows.push({
          name: name.slice(0, 28),
          buyAmt: String(Math.max(0, num(f[1])) || ''), sellAmt: String(Math.max(0, num(f[2])) || ''),
          buyPrice: String(Math.max(0, num(f[3])) || ''), sellPrice: String(Math.max(0, num(f[4])) || ''),
          qty: String(Math.max(0, num(f[5])) || ''), fee: String(Math.max(0, num(f[6])) || ''),
          buyRate: String(Math.max(0, num(f[7])) || ''), sellRate: String(Math.max(0, num(f[8])) || '')
        });
      });
      if (rows.length) { state.rows = rows.slice(0, MAX_ROWS); touched = true; }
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
    if (HAS_FX) lines.push(T.sumFx + ': ' + fmtNum(c.fx, 0));
    lines.push(T.sumProceeds + ': ' + fmtExact(c.proceeds));
    lines.push(T.sumCost + ': ' + fmtExact(c.cost));
    lines.push(T.sumFees + ': ' + fmtExact(c.fees));
    lines.push(T.sumGains + ': +' + fmtExact(c.gains));
    lines.push(T.sumLosses + ': −' + fmtExact(Math.abs(c.losses)));
    lines.push(T.sumNet + ': ' + (c.netGain < 0 ? '−' : '') + fmtExact(Math.abs(c.netGain)));
    if (MODE === 'kr') lines.push(T.sumDed + ': ' + fmtExact(c.ded));
    lines.push(T.sumTaxable + ': ' + fmtExact(c.taxable));
    lines.push(T.sumTax + ': ' + fmtExact(c.tax));
    lines.push(T.sumAfter + ': ' + (c.afterTax < 0 ? '−' : '') + fmtExact(Math.abs(c.afterTax)));
    lines.push(T.sumEff + ': ' + fmtNum(c.effRate, 2) + '%');
    if (c.extra > 0) lines.push(T.sumExtra + ': ' + fmtExact(c.savedExtra));
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    state.fx = DEFAULTS.fx;
    state.deduction = DEFAULTS.deduction;
    state.extraLoss = DEFAULTS.extraLoss;
    state.mode = DEFAULTS.mode;
    state.holding = DEFAULTS.holding || 'short';
    state.fedRate = DEFAULTS.fedRate || 22;
    state.ltBracket = DEFAULTS.ltBracket || 15;
    state.stateRate = DEFAULTS.stateRate || 0;
    state.niit = !!DEFAULTS.niit;
    state.rows = cloneRows(DEFAULTS.rows);
    syncForm();
    rebuildRows();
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
        if (t.id === 'in-fx') {
          state.fx = num(t.value);
          syncChips('#fx-chips .chip', 'data-fx', state.fx);
          render();
        } else if (t.id === 'in-deduction') {
          state.deduction = num(t.value);
          syncChips('#ded-chips .chip', 'data-ded', state.deduction);
          render();
        } else if (t.id === 'in-staterate') {
          state.stateRate = num(t.value);
          syncChips('#state-chips .chip', 'data-state', state.stateRate);
          render();
        } else if (t.id === 'in-extraloss') {
          state.extraLoss = t.value;
          syncChips('#extra-chips .chip', 'data-extra', num(t.value));
          render();
        }
      });
      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        if (t.name === 'mode' && (t.value === 'amount' || t.value === 'price')) {
          state.mode = t.value;
          rebuildRows();
          render();
        } else if (t.name === 'holding' && (t.value === 'short' || t.value === 'long')) {
          state.holding = t.value;
          syncForm();
          render();
        } else if (t.id === 'in-niit') {
          state.niit = !!t.checked;
          render();
        }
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
    chipGroup('fx-chips', 'data-fx', function (v) { state.fx = v; });
    chipGroup('ded-chips', 'data-ded', function (v) { state.deduction = v; });
    chipGroup('state-chips', 'data-state', function (v) { state.stateRate = v; });
    chipGroup('extra-chips', 'data-extra', function (v) { state.extraLoss = String(v); });
    chipGroup('fed-chips', 'data-fed', function (v) { state.fedRate = v; });

    var ltWrap = document.getElementById('lt-tabs');
    if (ltWrap) {
      ltWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.tab') : null;
        if (!btn) return;
        state.ltBracket = num(btn.getAttribute('data-lt'));
        syncForm();
        render();
      });
    }

    var tradeWrap = document.getElementById('trade-rows');
    if (tradeWrap) {
      tradeWrap.addEventListener('input', function (e) {
        var t = e.target;
        var row = t && t.closest ? t.closest('.trade-row') : null;
        if (!row) return;
        var i = parseInt(row.getAttribute('data-i'), 10);
        if (!state.rows[i]) return;
        var r = state.rows[i];
        if (t.classList.contains('trade-name')) r.name = t.value;
        else if (t.classList.contains('trade-buy')) r.buyAmt = t.value;
        else if (t.classList.contains('trade-sell')) r.sellAmt = t.value;
        else if (t.classList.contains('trade-buyprice')) r.buyPrice = t.value;
        else if (t.classList.contains('trade-sellprice')) r.sellPrice = t.value;
        else if (t.classList.contains('trade-qty')) r.qty = t.value;
        else if (t.classList.contains('trade-fee')) r.fee = t.value;
        else if (t.classList.contains('trade-buyrate')) r.buyRate = t.value;
        else if (t.classList.contains('trade-sellrate')) r.sellRate = t.value;
        else return;
        render();
      });
      tradeWrap.addEventListener('click', function (e) {
        var del = e.target && e.target.closest ? e.target.closest('.row-del') : null;
        if (!del) return;
        var i = parseInt(del.getAttribute('data-del'), 10);
        if (isNaN(i)) return;
        state.rows.splice(i, 1);
        if (!state.rows.length) state.rows.push(blankRow());
        rebuildRows();
        render();
      });
    }
    var addRow = document.getElementById('btn-add-row');
    if (addRow) {
      addRow.addEventListener('click', function () {
        if (state.rows.length >= MAX_ROWS) { toast(T.maxRows); return; }
        state.rows.push(blankRow());
        rebuildRows();
        render();
        var nodes = document.querySelectorAll('#trade-rows .trade-row');
        if (nodes.length) {
          var last = nodes[nodes.length - 1];
          var inp = last.querySelector('input');
          if (inp) { try { inp.focus(); } catch (e2) {} }
        }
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
    rebuildRows();
    bind();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
