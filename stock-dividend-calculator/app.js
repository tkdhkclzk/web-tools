/* Stock Dividend Calculator (KO / EN / JA)
 * Pure static app — all calculations happen in the browser.
 * Language is detected from <html lang="..."> (ko, en, ja).
 */
(function () {
  'use strict';

  var LANG = (document.documentElement.lang || 'ko').toLowerCase().slice(0, 2);
  if (LANG !== 'en' && LANG !== 'ja') LANG = 'ko';

  /* EN (USD) and JA (JPY) use their own defaults/tax, so keep saved state per language. */
  var STORAGE_KEY = 'stock-dividend-calculator:v1' + (LANG === 'ko' ? '' : ':' + LANG);
  var THEME_KEY = 'web-tools:theme';
  var TAX_RATE = LANG === 'ja' ? 0.20315 : 0.154; // JA: 特定口座 20.315% / KO: Korean dividend withholding (incl. local tax)
  var FIN_LIMIT = 20000000; // annual comprehensive financial income threshold (KO only; JA gauge hidden)
  /* Input unit: KO/JA enter amounts in 만원 (×10,000 KRW); EN enters plain USD. */
  var UNIT = LANG === 'en' ? 1 : 10000;

  /* EN tax modes reuse the same keys: domestic = qualified 15%,
     foreign = qualified 20%, covered = partially taxable share at 15%,
     exempt = qualified 0% / tax-exempt reference. */
  function taxRateFor(mode) {
    if (LANG !== 'en') return TAX_RATE;
    return mode === 'foreign' ? 0.20 : 0.15;
  }

  var PRESET_BASE = [
    { key: 'samsung', yieldPct: 10.3, taxMode: 'domestic', coveredPct: 15, frequency: 'quarterly' },
    { key: 'hyundai', yieldPct: 3.2, taxMode: 'domestic', coveredPct: 15, frequency: 'quarterly' },
    { key: 'skhynix', yieldPct: 3.5, taxMode: 'domestic', coveredPct: 15, frequency: 'quarterly' },
    { key: 'kodex', yieldPct: 23.0, taxMode: 'covered', coveredPct: 15, frequency: 'monthly' },
    { key: 'spy', yieldPct: 1.3, taxMode: 'foreign', coveredPct: 15, frequency: 'quarterly' },
    { key: 'qld', yieldPct: 0.0, taxMode: 'foreign', coveredPct: 15, frequency: 'quarterly' },
    { key: 'custom', yieldPct: 3.0, taxMode: 'domestic', coveredPct: 15, frequency: 'quarterly' }
  ];

  var DICT = {
    ko: {
      locale: 'ko-KR',
      customFallback: '직접 입력 종목',
      freq: {
        monthly: { label: '매월', badge: '월 · 연 12회', perYear: 12, note: '매월 지급(연 12회) 기준으로 연 배당금을 나눈 참고 금액입니다. 실제 지급 일정·금액은 달라질 수 있습니다.' },
        quarterly: { label: '분기', badge: '분기 · 연 4회', perYear: 4, note: '분기 지급(연 4회) 기준으로 연 배당금을 나눈 참고 금액입니다. 실제 지급 일정·금액은 달라질 수 있습니다.' },
        annual: { label: '연 1회', badge: '연 1회', perYear: 1, note: '연 1회 지급 기준으로 연 배당금을 그대로 표시합니다. 실제 지급 일정·금액은 달라질 수 있습니다.' }
      },
      taxLabel: {
        domestic: '국내 배당 15.4%',
        foreign: '해외 배당 15.4%',
        covered: function (p) { return '국내 타겟커버드콜(과세 비중 ' + p + '%)'; },
        exempt: '비과세(참고)'
      },
      taxBadge: {
        domestic: '국내 15.4%',
        foreign: '해외 15.4%',
        covered: function (p) { return '과세 비중 ' + p + '%'; },
        exempt: '비과세 참고'
      },
      presetApplied: function (n) { return n + ' 프리셋을 적용했어요 (참고 수치)'; },
      customApplied: '직접 입력 모드로 전환했어요',
      resetConfirm: '입력한 내용을 지우고 기본 상태로 되돌릴까요?',
      resetDone: '기본 상태로 초기화했어요',
      copyOk: '결과 요약을 복사했어요',
      copyFail: '복사에 실패했어요. 화면의 값을 직접 선택해 복사해 주세요.',
      resultMeta: function (name, y) { return name + ' · 연 ' + y + '%'; },
      resultSub: function (netAnnual, netYield, taxAnnual) {
        return '세후 연 ' + netAnnual + ' · 세후 수익률 ' + netYield + '% · 연 예상 세금 ' + taxAnnual;
      },
      presetInfo: function (name, taxText, freqLabel, y) {
        return '현재 조건: ' + name + ' · ' + taxText + ' · ' + freqLabel + ' 지급 · 연 ' + y + '% (참고 수치)';
      },
      taxZero: '과세 대상 배당소득이 없습니다(비과세 또는 투자금 0원).',
      taxWithin: function (pct, remaining) { return '이 종목만으로 기준의 ' + pct + '% · 남은 한도 ' + remaining; },
      taxOver: function (pct, excess) { return '이 종목만으로 기준의 ' + pct + '% · 기준을 ' + excess + ' 초과'; },
      taxDetail: function (sharePct, taxText) { return '과세 대상 = 세전 배당금 × ' + sharePct + '% · ' + taxText; },
      targetUnavailable: '계산 불가',
      targetUnavailableNote: '연 배당수익률을 0보다 크게 입력하세요.',
      targetZero: '목표 월배당을 0보다 크게 입력하세요.',
      targetZeroValue: '0원',
      targetMore: function (amt) { return '현재 투자금보다 ' + amt + ' 더 필요'; },
      targetLess: function (amt) { return '현재 투자금보다 ' + amt + ' 적게 필요'; },
      targetEqual: '현재 투자금으로 목표를 채웁니다',
      targetNote: function (netYield) { return '세후 연 배당수익률 ' + netYield + '%를 기준으로 역산합니다.'; },
      summaryHead: '[종목별 예상 배당금 요약]',
      summaryStock: function (n) { return '• 종목: ' + n; },
      summaryInvestment: function (v) { return '• 투자금: ' + v; },
      summaryYield: function (v) { return '• 연 배당수익률: ' + v + '% (참고 수치)'; },
      summaryTax: function (v) { return '• 과세 방식: ' + v; },
      summaryFrequency: function (v) { return '• 배당 주기: ' + v; },
      summaryGrossAnnual: function (v) { return '• 세전 연 배당금: ' + v; },
      summaryNetAnnual: function (v) { return '• 세후 연 배당금: ' + v; },
      summaryGrossMonthly: function (v) { return '• 세전 월 환산: ' + v; },
      summaryNetMonthly: function (v) { return '• 세후 월 환산: ' + v; },
      summaryPerPayment: function (g, n, f) { return '• 배당 1회당(' + f + '): 세전 ' + g + ' / 세후 ' + n; },
      summaryTaxable: function (income, ratio, gapText) {
        return '• 과세 대상 연 배당소득: ' + income + ' / 연 2,000만 원 기준 ' + ratio + '% (' + gapText + ')';
      },
      summaryGapOver: function (amt) { return '기준 초과 ' + amt; },
      summaryGapUnder: function (amt) { return '여유 ' + amt; },
      summaryTarget: function (target, required) { return '• 목표 월배당: ' + target + ' → 필요 투자금: ' + required; },
      summaryTargetNA: function (target) { return '• 목표 월배당: ' + target + ' → 배당수익률을 입력하면 필요 투자금을 계산합니다.'; },
      summaryDisclaimer: '※ 참고용 시뮬레이션이며 실제 배당금·수익률·세액은 변동될 수 있고 투자 권유가 아닙니다.',
      presetText: {
        samsung: { name: '삼성전자 (005930)', ref: '약 10.3%', meta: '국내 보통주 · 15.4%', desc: '향후 12개월 배당 추정 기준 참고 배당수익률 약 10.3% (2026년 12월 공개 자료, 변동 가능)' },
        hyundai: { name: '현대차 (005380)', ref: '약 3.2%', meta: '국내 보통주 · 15.4%', desc: '최소 DPS 10,000원과 현재 주가를 기준으로 한 참고 배당수익률 약 3.2%' },
        skhynix: { name: 'SK하이닉스 (000660)', ref: '약 3.5%', meta: '국내 보통주 · 15.4%', desc: '2026 회계연도 배당 계획을 단순 환산한 참고 배당수익률 약 3.5% (추정)' },
        kodex: { name: 'KODEX 200타겟위클리커버드콜 (498400)', ref: '약 23%', meta: '커버드콜 · 과세 비중 15%', desc: '국내 타겟 커버드콜 ETF의 참고 분배율 약 23%. 과세 비중 15%는 조정 가능한 기본 가정입니다.' },
        spy: { name: 'S&P 500 ETF (SPY/VOO 참고)', ref: '약 1.3%', meta: '해외 ETF · 15.4%', desc: '미국 S&P 500 ETF의 참고 배당수익률 약 1.2~1.3%' },
        qld: { name: '나스닥100 / QLD 참고', ref: '저배당', meta: '성장형 · 직접 수정', desc: '성장형·저배당 ETF 참고 프리셋입니다. 실제 분배율은 0%가 아닐 수 있으니 직접 수정하세요.' },
        custom: { name: '직접 입력', ref: '자유 설정', meta: '종목명·수익률·주기·과세', desc: '원하는 종목명, 투자금, 배당수익률, 배당 주기, 과세 방식을 직접 입력합니다.' }
      }
    },

    en: {
      locale: 'en-US',
      customFallback: 'Custom stock',
      freq: {
        monthly: { label: 'Monthly', badge: 'Monthly · 12/yr', perYear: 12, note: 'Reference: annual dividend divided into 12 monthly payments. Actual payment dates and amounts may differ.' },
        quarterly: { label: 'Quarterly', badge: 'Quarterly · 4/yr', perYear: 4, note: 'Reference: annual dividend divided into 4 quarterly payments. Actual payment dates and amounts may differ.' },
        annual: { label: 'Annual', badge: 'Annual · 1/yr', perYear: 1, note: 'Reference: the annual dividend as a single yearly payment. Actual payment dates and amounts may differ.' }
      },
      taxLabel: {
        domestic: 'Qualified dividends 15%',
        foreign: 'Qualified dividends 20%',
        covered: function (p) { return 'Partially taxable (taxable share ' + p + '% at 15%)'; },
        exempt: 'Qualified 0% / tax-exempt (reference)'
      },
      taxBadge: {
        domestic: 'Qualified 15%',
        foreign: 'Qualified 20%',
        covered: function (p) { return 'Taxable ' + p + '%'; },
        exempt: 'Qualified 0%'
      },
      presetApplied: function (n) { return n + ' preset applied (reference figures)'; },
      customApplied: 'Switched to custom input',
      resetConfirm: 'Clear your inputs and return to the default state?',
      resetDone: 'Reset to the default state',
      copyOk: 'Result summary copied',
      copyFail: 'Copy failed. Please select the values on screen and copy them manually.',
      resultMeta: function (name, y) { return name + ' · ' + y + '% p.a.'; },
      resultSub: function (netAnnual, netYield, taxAnnual) {
        return 'After-tax ' + netAnnual + '/yr · after-tax yield ' + netYield + '% · est. annual tax ' + taxAnnual;
      },
      presetInfo: function (name, taxText, freqLabel, y) {
        return 'Current setup: ' + name + ' · ' + taxText + ' · ' + freqLabel + ' payout · ' + y + '% p.a. (reference)';
      },
      taxZero: 'No taxable dividend income (tax-exempt or zero investment).',
      taxWithin: function (pct, remaining) { return 'This stock alone uses ' + pct + '% of the threshold · ' + remaining + ' of headroom'; },
      taxOver: function (pct, excess) { return 'This stock alone uses ' + pct + '% of the threshold · ' + excess + ' over the limit'; },
      taxDetail: function (sharePct, taxText) { return 'Taxable income = pre-tax dividend × ' + sharePct + '% · ' + taxText; },
      targetUnavailable: 'Not available',
      targetUnavailableNote: 'Enter an annual dividend yield greater than 0.',
      targetZero: 'Enter a target monthly dividend greater than 0.',
      targetZeroValue: '$0',
      targetMore: function (amt) { return amt + ' more than your current investment'; },
      targetLess: function (amt) { return amt + ' less than your current investment'; },
      targetEqual: 'Your current investment meets the target',
      targetNote: function (netYield) { return 'Reverse-calculated using an after-tax annual yield of ' + netYield + '%.'; },
      summaryHead: '[Stock Dividend Estimate Summary]',
      summaryStock: function (n) { return '• Stock: ' + n; },
      summaryInvestment: function (v) { return '• Investment: ' + v; },
      summaryYield: function (v) { return '• Annual dividend yield: ' + v + '% (reference)'; },
      summaryTax: function (v) { return '• Tax treatment: ' + v; },
      summaryFrequency: function (v) { return '• Payout frequency: ' + v; },
      summaryGrossAnnual: function (v) { return '• Pre-tax annual dividend: ' + v; },
      summaryNetAnnual: function (v) { return '• After-tax annual dividend: ' + v; },
      summaryGrossMonthly: function (v) { return '• Pre-tax monthly equivalent: ' + v; },
      summaryNetMonthly: function (v) { return '• After-tax monthly equivalent: ' + v; },
      summaryPerPayment: function (g, n, f) { return '• Per payout (' + f + '): pre-tax ' + g + ' / after-tax ' + n; },
      summaryTaxable: function (income) {
        return '• Taxable annual dividend income: ' + income + ' (US qualified dividends are generally taxed at 0% / 15% / 20% depending on income)';
      },
      summaryGapOver: function (amt) { return 'over by ' + amt; },
      summaryGapUnder: function (amt) { return amt + ' of headroom'; },
      summaryTarget: function (target, required) { return '• Target monthly dividend: ' + target + ' → investment needed: ' + required; },
      summaryTargetNA: function (target) { return '• Target monthly dividend: ' + target + ' → enter a yield above 0% to calculate the investment needed.'; },
      summaryDisclaimer: '※ Reference simulation only. Actual dividends, yields and taxes may change. Not investment advice.',
      presetText: {
        samsung: { name: 'Samsung Electronics (005930)', ref: '~10.3%', meta: 'Korean stock · ref. yield', desc: 'Reference yield ~10.3% based on a forward 12-month dividend estimate (public data as of Dec 2026; subject to change). Tax is shown at the 15% qualified rate as a rough estimate; Korean withholding and FX are not modelled separately.' },
        hyundai: { name: 'Hyundai Motor (005380)', ref: '~3.2%', meta: 'Korean stock · ref. yield', desc: 'Reference yield ~3.2% based on the minimum DPS of KRW 10,000 and the current share price. Tax is shown at the 15% qualified rate as a rough estimate; Korean withholding and FX are not modelled separately.' },
        skhynix: { name: 'SK hynix (000660)', ref: '~3.5%', meta: 'Korean stock · ref. yield', desc: 'Reference yield ~3.5% based on a simple conversion of the FY2026 dividend plan (estimate). Tax is shown at the 15% qualified rate as a rough estimate; Korean withholding and FX are not modelled separately.' },
        kodex: { name: 'KODEX 200 Target Weekly Covered Call (498400)', ref: '~23%', meta: 'Covered call · 15% taxable share', desc: 'Reference distribution yield ~23% for a Korean target covered-call ETF. The 15% taxable share is an editable default assumption.' },
        spy: { name: 'S&P 500 ETF (SPY/VOO ref.)', ref: '~1.3%', meta: 'US ETF · qualified 15%', desc: 'Reference dividend yield ~1.2–1.3% for a US S&P 500 ETF.' },
        qld: { name: 'Nasdaq 100 / QLD ref.', ref: 'Low yield', meta: 'Growth · editable', desc: 'Growth / low-yield ETF reference preset. The actual distribution yield may not be 0%, so edit it as needed.' },
        custom: { name: 'Custom input', ref: 'Free setup', meta: 'Name · yield · frequency · tax', desc: 'Enter any stock name, investment amount, annual dividend yield, payout frequency and tax treatment.' }
      }
    },

    ja: {
      locale: 'ja-JP',
      customFallback: '直接入力の銘柄',
      freq: {
        monthly: { label: '毎月', badge: '毎月 · 年12回', perYear: 12, note: '毎月支払い（年12回）基準で年間配当を割った参考金額です。実際の支払時期・金額は異なる場合があります。' },
        quarterly: { label: '四半期', badge: '四半期 · 年4回', perYear: 4, note: '四半期支払い（年4回）基準で年間配当を割った参考金額です。実際の支払時期・金額は異なる場合があります。' },
        annual: { label: '年1回', badge: '年1回', perYear: 1, note: '年1回支払い基準で年間配当をそのまま表示しています。実際の支払時期・金額は異なる場合があります。' }
      },
      taxLabel: {
        domestic: '特定口座（日本株・投資信託）20.315%',
        foreign: '海外配当（特定口座）20.315%',
        covered: function (p) { return '課税割合を指定（' + p + '% × 20.315%）'; },
        exempt: 'NISA（非課税）'
      },
      taxBadge: {
        domestic: '特定口座 20.315%',
        foreign: '海外配当 20.315%',
        covered: function (p) { return '課税割合 ' + p + '%'; },
        exempt: 'NISA 非課税'
      },
      presetApplied: function (n) { return n + ' プリセットを適用しました（参考値）'; },
      customApplied: '直接入力モードに切り替えました',
      resetConfirm: '入力内容を消して初期状態に戻りますか？',
      resetDone: '初期状態にリセットしました',
      copyOk: '結果の概要をコピーしました',
      copyFail: 'コピーに失敗しました。画面の値を選択してコピーしてください。',
      resultMeta: function (name, y) { return name + ' · 年 ' + y + '%'; },
      resultSub: function (netAnnual, netYield, taxAnnual) {
        return '税引後 年 ' + netAnnual + ' · 税引後利回り ' + netYield + '% · 年間税額見込 ' + taxAnnual;
      },
      presetInfo: function (name, taxText, freqLabel, y) {
        return '現在の条件：' + name + '・' + taxText + '・' + freqLabel + '支払い・年 ' + y + '%（参考値）';
      },
      taxZero: '課税対象の配当所得はありません（非課税または投資額0）。',
      taxWithin: function (pct, remaining) { return 'この銘柄のみで基準の ' + pct + '%・残り枠 ' + remaining; },
      taxOver: function (pct, excess) { return 'この銘柄のみで基準の ' + pct + '%・基準を ' + excess + ' 超過'; },
      taxDetail: function (sharePct, taxText) { return '課税対象 ＝ 税引前配当 × ' + sharePct + '%・' + taxText; },
      targetUnavailable: '計算不可',
      targetUnavailableNote: '年間配当利回りを0より大きい値にしてください。',
      targetZero: '目標月額配当を0より大きい値にしてください。',
      targetZeroValue: '0円',
      targetMore: function (amt) { return '現在の投資額より ' + amt + ' 多く必要'; },
      targetLess: function (amt) { return '現在の投資額より ' + amt + ' 少なくて済む'; },
      targetEqual: '現在の投資額で目標を満たします',
      targetNote: function (netYield) { return '税引後年間配当利回り ' + netYield + '%を基準に逆算しています。'; },
      summaryHead: '[銘柄別 配当金見込の概要]',
      summaryStock: function (n) { return '• 銘柄：' + n; },
      summaryInvestment: function (v) { return '• 投資額：' + v; },
      summaryYield: function (v) { return '• 年間配当利回り：' + v + '%（参考値）'; },
      summaryTax: function (v) { return '• 課税方式：' + v; },
      summaryFrequency: function (v) { return '• 配当頻度：' + v; },
      summaryGrossAnnual: function (v) { return '• 税引前 年間配当：' + v; },
      summaryNetAnnual: function (v) { return '• 税引後 年間配当：' + v; },
      summaryGrossMonthly: function (v) { return '• 税引前 月額換算：' + v; },
      summaryNetMonthly: function (v) { return '• 税引後 月額換算：' + v; },
      summaryPerPayment: function (g, n, f) { return '• 配当1回あたり（' + f + '）：税引前 ' + g + ' / 税引後 ' + n; },
      summaryTaxable: function (income) {
        return '• 課税対象の年間配当所得：' + income + '（特定口座は税率20.315%、NISAは非課税）';
      },
      summaryGapOver: function (amt) { return '基準超過 ' + amt; },
      summaryGapUnder: function (amt) { return '余裕 ' + amt; },
      summaryTarget: function (target, required) { return '• 目標月額配当：' + target + ' → 必要投資額：' + required; },
      summaryTargetNA: function (target) { return '• 目標月額配当：' + target + ' → 利回りを0%より大きく入力すると必要投資額を計算します。'; },
      summaryDisclaimer: '※ 参考用のシミュレーションであり、実際の配当金・利回り・税額は変動することがあります。投資助言ではありません。',
      presetText: {
        samsung: { name: 'サムスン電子 (005930)', ref: '約10.3%', meta: '韓国株 · 20.315%で試算', desc: '今後12か月の配当予想を基にした参考配当利回り約10.3%（2026年12月時点の公開資料、変動可能）。税金は特定口座の税率20.315%で簡易試算しています。' },
        hyundai: { name: '現代自動車 (005380)', ref: '約3.2%', meta: '韓国株 · 20.315%で試算', desc: '最小DPS 10,000ウォンと現在株価を基にした参考配当利回り約3.2%。税金は特定口座の税率20.315%で簡易試算しています。' },
        skhynix: { name: 'SKハイニックス (000660)', ref: '約3.5%', meta: '韓国株 · 20.315%で試算', desc: '2026年度の配当計画を単純換算した参考配当利回り約3.5%（推定）。税金は特定口座の税率20.315%で簡易試算しています。' },
        kodex: { name: 'KODEX 200ターゲット・ウィークリー・カバードコール (498400)', ref: '約23%', meta: 'カバードコール · 課税割合15%', desc: '韓国ターゲット・カバードコールETFの参考分配率約23%。課税割合15%は編集可能な初期仮定で、税率は20.315%で簡易試算しています。' },
        spy: { name: 'S&P 500 ETF (SPY/VOO 参考)', ref: '約1.3%', meta: '海外ETF · 20.315%', desc: '米国S&P 500 ETFの参考配当利回り約1.2〜1.3%。米国源泉徴収・外国税額控除は含めず、特定口座の税率20.315%で試算しています。' },
        qld: { name: 'ナスダック100 / QLD 参考', ref: '低配当', meta: '成長型 · 直接編集', desc: '成長型・低配当ETFの参考プリセットです。実際の分配率は0%でない場合があるため、必要に応じて編集してください。' },
        custom: { name: '直接入力', ref: '自由設定', meta: '銘柄名・利回り・頻度・課税', desc: '銘柄名、投資額、年間配当利回り、配当頻度、課税方式を自由に入力します。' }
      }
    }
  };

  var D = DICT[LANG];
  var LOCALE = D.locale;

  function mergePreset(base) {
    var text = D.presetText[base.key] || {};
    /* EN: 'foreign' means qualified 20%, so US presets default to qualified 15%. */
    var taxMode = (LANG === 'en' && base.taxMode === 'foreign') ? 'domestic' : base.taxMode;
    return {
      key: base.key,
      yieldPct: base.yieldPct,
      taxMode: taxMode,
      coveredPct: base.coveredPct,
      frequency: base.frequency,
      name: text.name || base.key,
      ref: text.ref || '',
      meta: text.meta || '',
      desc: text.desc || ''
    };
  }

  var PRESETS = PRESET_BASE.map(mergePreset);
  var PRESET_MAP = {};
  PRESETS.forEach(function (p) { PRESET_MAP[p.key] = p; });

  // ---------------------------------------------------------------- helpers

  function $(id) {
    return document.getElementById(id);
  }

  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function fmtInt(n) {
    return Math.round(n).toLocaleString(LOCALE);
  }

  function fmtPct(v, digits) {
    var d = digits === undefined ? 2 : digits;
    var x = Number(num(v).toFixed(d));
    return x.toLocaleString(LOCALE, { maximumFractionDigits: d });
  }

  function exactWon(v) {
    var sign = v < 0 ? '−' : '';
    var n = fmtInt(Math.abs(v));
    if (LANG === 'en') return sign + '$' + n;
    if (LANG === 'ja') return sign + n + '円';
    return sign + n + '원';
  }

  function signedWon(v) {
    if (Math.abs(v) < 0.5) return exactWon(0);
    return (v > 0 ? '+' : '−') + exactWon(Math.abs(v));
  }

  function freqInfo(key) {
    return D.freq[key] || D.freq.quarterly;
  }

  function taxShare(mode, coveredPct) {
    if (mode === 'covered') return clamp(num(coveredPct), 0, 100) / 100;
    if (mode === 'exempt') return 0;
    return 1;
  }

  function taxLabel(mode, coveredPct) {
    var p = fmtPct(coveredPct, 0);
    if (mode === 'covered') return D.taxLabel.covered(p);
    if (mode === 'exempt') return D.taxLabel.exempt;
    if (mode === 'foreign') return D.taxLabel.foreign;
    return D.taxLabel.domestic;
  }

  function taxBadge(mode, coveredPct) {
    var p = fmtPct(coveredPct, 0);
    if (mode === 'covered') return D.taxBadge.covered(p);
    if (mode === 'exempt') return D.taxBadge.exempt;
    if (mode === 'foreign') return D.taxBadge.foreign;
    return D.taxBadge.domestic;
  }

  // ---------------------------------------------------------------- state

  var state = null;
  var toastTimer = null;

  function defaultState() {
    if (LANG === 'en') {
      return {
        selected: 'spy',
        customName: '',
        investmentMan: 10000,
        yieldPct: 1.3,
        taxMode: 'domestic',
        coveredPct: 15,
        frequency: 'quarterly',
        targetMonthlyMan: 1000
      };
    }
    if (LANG === 'ja') {
      /* Blog example: 1,000万円 invested at 3.0% in a 特定口座, target 月10万円. */
      return {
        selected: 'custom',
        customName: '',
        investmentMan: 1000,
        yieldPct: 3.0,
        taxMode: 'domestic',
        coveredPct: 15,
        frequency: 'quarterly',
        targetMonthlyMan: 10
      };
    }
    return {
      selected: 'samsung',
      customName: '',
      investmentMan: 1000,
      yieldPct: 10.3,
      taxMode: 'domestic',
      coveredPct: 15,
      frequency: 'quarterly',
      targetMonthlyMan: 100
    };
  }

  function sanitizeState(s) {
    var fallbackKey = LANG === 'en' ? 'spy' : (LANG === 'ja' ? 'custom' : 'samsung');
    var selected = s && typeof s.selected === 'string' && (s.selected === 'custom' || PRESET_MAP[s.selected]) ? s.selected : fallbackKey;
    var preset = PRESET_MAP[selected] || PRESET_MAP[fallbackKey];
    var taxMode = s && (s.taxMode === 'domestic' || s.taxMode === 'foreign' || s.taxMode === 'covered' || s.taxMode === 'exempt') ? s.taxMode : preset.taxMode;
    var frequency = s && (s.frequency === 'monthly' || s.frequency === 'quarterly' || s.frequency === 'annual') ? s.frequency : preset.frequency;
    return {
      selected: selected,
      customName: s && typeof s.customName === 'string' ? s.customName.slice(0, 60) : '',
      investmentMan: s && s.investmentMan !== undefined ? Math.max(0, num(s.investmentMan)) : (LANG === 'en' ? 10000 : 1000),
      yieldPct: s && s.yieldPct !== undefined ? clamp(num(s.yieldPct), 0, 100) : preset.yieldPct,
      taxMode: taxMode,
      coveredPct: s && s.coveredPct !== undefined ? clamp(num(s.coveredPct), 0, 100) : 15,
      frequency: frequency,
      targetMonthlyMan: s && s.targetMonthlyMan !== undefined ? Math.max(0, num(s.targetMonthlyMan)) : (LANG === 'en' ? 1000 : (LANG === 'ja' ? 10 : 100))
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return sanitizeState(parsed);
      }
    } catch (e) {
      /* ignore and use default */
    }
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* storage may be unavailable; calculator still works */
    }
  }

  function displayName() {
    if (state.selected === 'custom') {
      return state.customName.trim() || D.customFallback;
    }
    var p = PRESET_MAP[state.selected] || PRESET_MAP.samsung;
    return p.name;
  }

  function markCustomIfNeeded() {
    if (state.selected !== 'custom') {
      state.customName = displayName();
      state.selected = 'custom';
    }
  }

  // ---------------------------------------------------------------- calculation

  function compute() {
    var investment = Math.max(0, num(state.investmentMan) * UNIT);
    var yieldPct = clamp(num(state.yieldPct), 0, 100);
    var share = taxShare(state.taxMode, state.coveredPct);
    var frequency = freqInfo(state.frequency);

    var grossAnnual = investment * (yieldPct / 100);
    var taxableAnnual = grossAnnual * share;
    var taxAnnual = taxableAnnual * taxRateFor(state.taxMode);
    var netAnnual = grossAnnual - taxAnnual;
    var grossMonthly = grossAnnual / 12;
    var netMonthly = netAnnual / 12;

    var grossPerPayment = grossAnnual / frequency.perYear;
    var netPerPayment = netAnnual / frequency.perYear;

    var netYieldPct = yieldPct * (1 - share * taxRateFor(state.taxMode));
    var targetMonthly = Math.max(0, num(state.targetMonthlyMan) * UNIT);
    var targetPrincipal = netYieldPct > 0 && targetMonthly > 0 ? (targetMonthly * 12) / (netYieldPct / 100) : 0;
    var targetDiff = targetPrincipal - investment;

    var finExcess = Math.max(0, taxableAnnual - FIN_LIMIT);
    var finRemaining = Math.max(0, FIN_LIMIT - taxableAnnual);
    var finRatio = FIN_LIMIT > 0 ? taxableAnnual / FIN_LIMIT : 0;

    return {
      investment: investment,
      yieldPct: yieldPct,
      share: share,
      frequency: frequency,
      grossAnnual: grossAnnual,
      taxableAnnual: taxableAnnual,
      taxAnnual: taxAnnual,
      netAnnual: netAnnual,
      grossMonthly: grossMonthly,
      netMonthly: netMonthly,
      grossPerPayment: grossPerPayment,
      netPerPayment: netPerPayment,
      netYieldPct: netYieldPct,
      targetMonthly: targetMonthly,
      targetPrincipal: targetPrincipal,
      targetDiff: targetDiff,
      finExcess: finExcess,
      finRemaining: finRemaining,
      finRatio: finRatio
    };
  }

  // ---------------------------------------------------------------- rendering

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderPresets() {
    var grid = $('preset-grid');
    while (grid.firstChild) grid.removeChild(grid.firstChild);

    PRESETS.forEach(function (p) {
      var btn = el('button', 'preset-card');
      btn.type = 'button';
      btn.dataset.preset = p.key;
      btn.title = p.desc;
      btn.setAttribute('aria-pressed', 'false');

      var top = el('span', 'preset-top');
      top.appendChild(el('span', 'preset-name', p.name));
      top.appendChild(el('span', 'preset-ref', p.ref));
      btn.appendChild(top);
      btn.appendChild(el('span', 'preset-meta', p.meta));

      btn.addEventListener('click', function () {
        applyPreset(p.key);
      });

      grid.appendChild(btn);
    });
  }

  function updatePresetUI() {
    var cards = document.querySelectorAll('.preset-card');
    for (var i = 0; i < cards.length; i++) {
      var active = cards[i].dataset.preset === state.selected;
      cards[i].classList.toggle('is-active', active);
      cards[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function updateQuickButtons() {
    var investBtns = document.querySelectorAll('.chip-btn[data-amount]');
    for (var i = 0; i < investBtns.length; i++) {
      var active = Number(investBtns[i].dataset.amount) === Math.round(state.investmentMan);
      investBtns[i].classList.toggle('is-active', active);
      investBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    var targetBtns = document.querySelectorAll('.chip-btn[data-target]');
    for (var j = 0; j < targetBtns.length; j++) {
      var activeTarget = Number(targetBtns[j].dataset.target) === Math.round(state.targetMonthlyMan);
      targetBtns[j].classList.toggle('is-active', activeTarget);
      targetBtns[j].setAttribute('aria-pressed', activeTarget ? 'true' : 'false');
    }
  }

  function setRangeFill(rangeEl) {
    var min = num(rangeEl.min);
    var max = num(rangeEl.max);
    var val = num(rangeEl.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    rangeEl.style.setProperty('--range-fill', clamp(pct, 0, 100) + '%');
  }

  function updateCoveredVisibility() {
    var box = $('covered-box');
    var show = state.taxMode === 'covered';
    box.hidden = !show;
    if (show) {
      $('covered-share').value = String(state.coveredPct);
      $('covered-readout').textContent = fmtPct(state.coveredPct, 0) + '%';
      setRangeFill($('covered-share'));
    }
  }

  function applyPreset(key) {
    if (key === 'custom') {
      state.customName = displayName();
      state.selected = 'custom';
    } else {
      var p = PRESET_MAP[key];
      if (!p) return;
      state.selected = key;
      state.yieldPct = p.yieldPct;
      state.taxMode = p.taxMode;
      state.coveredPct = p.coveredPct;
      state.frequency = p.frequency;
    }
    syncControls();
    onStateChange();
    if (key === 'custom') {
      var nameInput = $('stock-name');
      if (nameInput) {
        nameInput.focus();
        nameInput.select();
      }
      toast(D.customApplied);
    } else {
      toast(D.presetApplied(PRESET_MAP[key].name));
    }
  }

  function syncControls() {
    $('stock-name').value = displayName();
    $('investment').value = state.investmentMan > 0 ? String(state.investmentMan) : '';
    $('investment-readout').textContent = '= ' + exactWon(state.investmentMan * UNIT);
    $('yield').value = String(state.yieldPct);
    $('frequency').value = state.frequency;
    $('tax-mode').value = state.taxMode;
    $('covered-share').value = String(state.coveredPct);
    $('covered-readout').textContent = fmtPct(state.coveredPct, 0) + '%';
    $('target-monthly').value = state.targetMonthlyMan > 0 ? String(state.targetMonthlyMan) : '';
    updateCoveredVisibility();
    setRangeFill($('covered-share'));
    updateQuickButtons();
  }

  function updateResults() {
    var c = compute();
    var name = displayName();
    var frequency = c.frequency;
    var sharePct = fmtPct(c.share * 100, 0);
    var taxText = taxBadge(state.taxMode, state.coveredPct);

    $('result-name').textContent = D.resultMeta(name, fmtPct(c.yieldPct, 2));
    $('tax-pill').textContent = taxText;
    $('net-monthly').textContent = exactWon(c.netMonthly);
    $('result-sub').textContent = D.resultSub(
      exactWon(c.netAnnual),
      fmtPct(c.netYieldPct, 2),
      exactWon(c.taxAnnual)
    );
    $('gross-annual').textContent = exactWon(c.grossAnnual);
    $('net-annual').textContent = exactWon(c.netAnnual);
    $('gross-monthly').textContent = exactWon(c.grossMonthly);

    $('frequency-badge').textContent = frequency.badge;
    $('net-per-payment').textContent = exactWon(c.netPerPayment);
    $('gross-per-payment').textContent = exactWon(c.grossPerPayment);
    $('payout-note').textContent = frequency.note;

    $('taxable-annual').textContent = exactWon(c.taxableAnnual);
    /* The KRW 20M comprehensive-taxation gauge is Korea-only; EN/JA pages
       omit those elements, so every lookup below is guarded. */
    var finRatioEl = $('fin-ratio');
    if (finRatioEl) finRatioEl.textContent = fmtPct(c.finRatio * 100, 1) + '%';

    var ratioPct = clamp(c.finRatio * 100, 0, 100);
    var fill = $('gauge-fill');
    if (fill) {
      fill.style.width = (c.taxableAnnual > 0 ? Math.max(ratioPct, 1.5) : 0) + '%';
      fill.className = 'gauge-fill ' +
        (c.finRatio > 1 ? 'is-over' : c.finRatio >= 0.9 ? 'is-danger' : c.finRatio >= 0.6 ? 'is-warn' : 'is-ok');
    }
    var finGauge = $('fin-gauge');
    if (finGauge) finGauge.setAttribute('aria-valuenow', String(Math.round(ratioPct)));

    var statusEl = $('tax-status');
    if (!statusEl) {
      /* no threshold status outside KO */
    } else if (c.taxableAnnual <= 0.5) {
      statusEl.textContent = D.taxZero;
      statusEl.className = 'tax-status';
    } else if (c.finExcess > 0.5) {
      statusEl.textContent = D.taxOver(fmtPct(c.finRatio * 100, 1), exactWon(c.finExcess));
      statusEl.className = 'tax-status is-over';
    } else {
      statusEl.textContent = D.taxWithin(fmtPct(c.finRatio * 100, 1), exactWon(c.finRemaining));
      statusEl.className = 'tax-status' + (c.finRatio >= 0.9 ? ' is-danger' : '');
    }
    $('tax-detail').textContent = D.taxDetail(sharePct, taxLabel(state.taxMode, state.coveredPct));

    var targetPrincipalEl = $('target-principal');
    var targetDiffEl = $('target-diff');
    var targetNoteEl = $('target-note');
    if (c.netYieldPct <= 0 || c.targetMonthly <= 0) {
      targetPrincipalEl.textContent = D.targetUnavailable;
      targetDiffEl.textContent = c.targetMonthly <= 0 ? D.targetZero : D.targetUnavailableNote;
      targetDiffEl.className = 'target-diff';
      targetNoteEl.textContent = '';
    } else {
      var required = Math.ceil(c.targetPrincipal);
      targetPrincipalEl.textContent = exactWon(required);
      if (Math.abs(c.targetDiff) < 1) {
        targetDiffEl.textContent = D.targetEqual;
        targetDiffEl.className = 'target-diff is-equal';
      } else if (c.targetDiff > 0) {
        targetDiffEl.textContent = D.targetMore(exactWon(Math.ceil(c.targetDiff)));
        targetDiffEl.className = 'target-diff is-more';
      } else {
        targetDiffEl.textContent = D.targetLess(exactWon(Math.ceil(-c.targetDiff)));
        targetDiffEl.className = 'target-diff is-less';
      }
      targetNoteEl.textContent = D.targetNote(fmtPct(c.netYieldPct, 2));
    }

    $('preset-info').textContent = D.presetInfo(
      name,
      taxLabel(state.taxMode, state.coveredPct),
      frequency.label,
      fmtPct(c.yieldPct, 2)
    );
  }

  // ---------------------------------------------------------------- summary text

  function buildSummary(c) {
    var name = displayName();
    var frequency = c.frequency;
    var lines = [];
    lines.push(D.summaryHead);
    lines.push(D.summaryStock(name));
    lines.push(D.summaryInvestment(exactWon(c.investment)));
    lines.push(D.summaryYield(fmtPct(c.yieldPct, 2)));
    lines.push(D.summaryTax(taxLabel(state.taxMode, state.coveredPct)));
    lines.push(D.summaryFrequency(frequency.badge));
    lines.push(D.summaryGrossAnnual(exactWon(c.grossAnnual)));
    lines.push(D.summaryNetAnnual(exactWon(c.netAnnual)));
    lines.push(D.summaryGrossMonthly(exactWon(c.grossMonthly)));
    lines.push(D.summaryNetMonthly(exactWon(c.netMonthly)));
    lines.push(D.summaryPerPayment(exactWon(c.grossPerPayment), exactWon(c.netPerPayment), frequency.label));

    var gapText = c.finExcess > 0.5
      ? D.summaryGapOver(exactWon(c.finExcess))
      : D.summaryGapUnder(exactWon(c.finRemaining));
    lines.push(D.summaryTaxable(exactWon(c.taxableAnnual), fmtPct(c.finRatio * 100, 1), gapText));

    if (c.netYieldPct > 0 && c.targetMonthly > 0) {
      lines.push(D.summaryTarget(exactWon(c.targetMonthly), exactWon(Math.ceil(c.targetPrincipal))));
    } else {
      lines.push(D.summaryTargetNA(exactWon(c.targetMonthly)));
    }
    lines.push('');
    lines.push(D.summaryDisclaimer);
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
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
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('is-show');
    }, 2400);
  }

  // ---------------------------------------------------------------- state change

  function onStateChange() {
    saveState();
    updateResults();
    updatePresetUI();
  }

  // ---------------------------------------------------------------- init

  function initTheme() {
    var btn = $('theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* ignore */
      }
    });
  }

  function init() {
    state = loadState();
    initTheme();
    renderPresets();

    document.addEventListener('focusin', function (e) {
      var target = e.target;
      if (target && target.matches && target.matches('input[type="number"]')) {
        try { target.select(); } catch (err) { /* ignore */ }
      }
    });

    // Stock name
    var nameInput = $('stock-name');
    nameInput.addEventListener('input', function () {
      state.selected = 'custom';
      state.customName = nameInput.value;
      onStateChange();
    });

    // Investment amount (in 10,000 KRW units)
    var investmentInput = $('investment');
    investmentInput.addEventListener('input', function () {
      state.investmentMan = Math.max(0, num(investmentInput.value));
      $('investment-readout').textContent = '= ' + exactWon(state.investmentMan * UNIT);
      updateQuickButtons();
      onStateChange();
    });
    investmentInput.addEventListener('blur', function () {
      investmentInput.value = state.investmentMan > 0 ? String(state.investmentMan) : '';
    });

    // Yield
    var yieldInput = $('yield');
    yieldInput.addEventListener('input', function () {
      state.yieldPct = clamp(num(yieldInput.value), 0, 100);
      markCustomIfNeeded();
      onStateChange();
    });
    yieldInput.addEventListener('blur', function () {
      yieldInput.value = String(state.yieldPct);
    });

    // Frequency
    $('frequency').addEventListener('change', function () {
      state.frequency = this.value;
      markCustomIfNeeded();
      onStateChange();
    });

    // Tax mode
    $('tax-mode').addEventListener('change', function () {
      state.taxMode = this.value;
      markCustomIfNeeded();
      updateCoveredVisibility();
      onStateChange();
    });

    // Covered-call taxable share
    var coveredSlider = $('covered-share');
    coveredSlider.addEventListener('input', function () {
      state.coveredPct = clamp(num(coveredSlider.value), 0, 100);
      $('covered-readout').textContent = fmtPct(state.coveredPct, 0) + '%';
      setRangeFill(coveredSlider);
      markCustomIfNeeded();
      onStateChange();
    });

    // Quick investment buttons
    var investBtns = document.querySelectorAll('.chip-btn[data-amount]');
    for (var i = 0; i < investBtns.length; i++) {
      investBtns[i].addEventListener('click', function () {
        state.investmentMan = Number(this.dataset.amount);
        investmentInput.value = String(state.investmentMan);
        $('investment-readout').textContent = '= ' + exactWon(state.investmentMan * UNIT);
        updateQuickButtons();
        onStateChange();
      });
    }

    // Target monthly dividend
    var targetInput = $('target-monthly');
    targetInput.addEventListener('input', function () {
      state.targetMonthlyMan = Math.max(0, num(targetInput.value));
      updateQuickButtons();
      onStateChange();
    });
    targetInput.addEventListener('blur', function () {
      targetInput.value = state.targetMonthlyMan > 0 ? String(state.targetMonthlyMan) : '';
    });

    var targetBtns = document.querySelectorAll('.chip-btn[data-target]');
    for (var j = 0; j < targetBtns.length; j++) {
      targetBtns[j].addEventListener('click', function () {
        state.targetMonthlyMan = Number(this.dataset.target);
        targetInput.value = String(state.targetMonthlyMan);
        updateQuickButtons();
        onStateChange();
      });
    }

    // Copy
    $('btn-copy').addEventListener('click', function () {
      copyText(buildSummary(compute()))
        .then(function () { toast(D.copyOk); })
        .catch(function () { toast(D.copyFail); });
    });

    // Reset
    $('btn-reset').addEventListener('click', function () {
      if (!window.confirm(D.resetConfirm)) return;
      state = defaultState();
      syncControls();
      onStateChange();
      toast(D.resetDone);
    });

    syncControls();
    updateResults();
    updatePresetUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
