/* Year-End Tax Refund Calculator (Korea) — shared logic (KO / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser.

   EVERGREEN DESIGN: every tax-year rule lives in ONE place — TAX_YEARS below.
   The URL (web-tools/year-end-tax-calculator/) and saved values (localStorage key without a year)
   never change. To add a new tax year (e.g. filing in 2028): copy the "2026" block, rename it to "2027",
   edit the numbers and the label, and the page, share links and saved inputs keep working.
   Everything is an estimate: the marginal rate and tax-credit room are derived from gross salary. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var raw = (htmlEl.lang || 'ko').toLowerCase();
  var MODE = raw.indexOf('ja') === 0 ? 'ja' : (raw.indexOf('en') === 0 ? 'en' : 'ko');
  var STORAGE_KEY = 'year-end-tax:v1:' + MODE;   /* no year in the key — records survive tax-year updates */

  /* =====================================================================
     TAX_YEARS — the single source of truth for every tax constant.
     ===================================================================== */
  var TAX_YEARS = {
    "2026": {
      /* 2026 income, year-end settlement filed Jan–Feb 2027.
         2026-12-22 amendments apply from 2027 income (filed 2028) and are NOT in this block. */
      label: { ko: '2026년 귀속 · 2027년 신고 기준', en: '2026 tax year · filed in 2027', ja: '2026年所得・2027年申告基準' },
      workIncomeDeduction: {
        /* 소득세법 §47: upTo, base, rate, from */
        bands: [
          { upTo: 5000000, base: 0, rate: 0.70, from: 0 },
          { upTo: 15000000, base: 3500000, rate: 0.40, from: 5000000 },
          { upTo: 45000000, base: 7500000, rate: 0.15, from: 15000000 },
          { upTo: 100000000, base: 12000000, rate: 0.05, from: 45000000 },
          { upTo: Infinity, base: 14750000, rate: 0.02, from: 100000000 }
        ],
        limit: 20000000
      },
      /* 소득세법 §55 basic tax brackets */
      brackets: [
        { upTo: 14000000, rate: 0.06, ded: 0 },
        { upTo: 50000000, rate: 0.15, ded: 1260000 },
        { upTo: 88000000, rate: 0.24, ded: 5760000 },
        { upTo: 150000000, rate: 0.35, ded: 15440000 },
        { upTo: 300000000, rate: 0.38, ded: 19940000 },
        { upTo: 500000000, rate: 0.40, ded: 25940000 },
        { upTo: 1000000000, rate: 0.42, ded: 35940000 },
        { upTo: Infinity, rate: 0.45, ded: 65940000 }
      ],
      localRate: 0.10,
      /* 4대 보험료 estimate used only for the marginal-rate / credit-room estimate */
      social: { npsRate: 0.0475, npsMonthCap: 6590000, healthRate: 0.040674, employRate: 0.009 },
      basicDeduction: 1500000,
      /* 조세특례제한법 §126의2 — card income deduction */
      card: {
        thresholdRate: 0.25, salarySplit: 70000000,
        rateCredit: 0.15, rateDebit: 0.30, rateCulture: 0.30, rateMarket: 0.40,
        baseLow: [3000000, 3500000, 4000000], baseHigh: [2500000, 2750000, 3000000],
        extraLow: 3000000, extraHigh: 2000000
      },
      /* 조세특례제한법 §95의18 / 소득세법 §59의4 — pension savings + IRP */
      pension: { salarySplit: 55000000, cap: 6000000, totalCap: 9000000, natLow: 0.15, natHigh: 0.12 },
      /* 조세특례제한법 §95의2 — housing rent tax credit */
      rent: { salaryLimit: 80000000, cap: 10000000, rateLow: 0.17, rateHigh: 0.15 },
      /* 소득세법 §59의4 — medical / education / donation */
      medical: { thresholdRate: 0.03, rate: 0.15, generalCap: 7000000 },
      education: { rate: 0.15, schoolCap: 3000000, collegeCap: 9000000 },
      donation: { split: 10000000, low: 0.15, high: 0.30 },
      /* 소득세법 §59의2 — child credit (age 9+ in 2026) & birth/adoption; 조특법 §92 marriage */
      childCredit: { amounts: [0, 250000, 550000], extraFrom: 2, extraEach: 400000, minAge: 9 },
      birthCredit: { none: 0, first: 300000, second: 500000, third: 700000 },
      marriageCredit: 500000,
      /* 소득세법 §59 — earned-income tax credit */
      earnedCredit: {
        threshold: 1300000, rateLow: 0.55, base: 715000, rateHigh: 0.30,
        capBands: [
          { from: 0, upTo: 33000000, base: 740000, floor: 740000, slope: 0 },
          { from: 33000000, upTo: 70000000, base: 740000, floor: 660000, slope: 0.008 },
          { from: 70000000, upTo: 120000000, base: 660000, floor: 500000, slope: 0.5 },
          { from: 120000000, upTo: Infinity, base: 500000, floor: 200000, slope: 0.5 }
        ]
      }
    }
  };
  var YEAR_KEYS = Object.keys(TAX_YEARS).sort();
  var LATEST_YEAR = YEAR_KEYS[YEAR_KEYS.length - 1];
  function yearCfg() { return TAX_YEARS[state.taxYear] || TAX_YEARS[LATEST_YEAR]; }

  function earnedDeduction(Y, s) {
    if (s <= 0) return 0;
    var w = Y.workIncomeDeduction, d = 0;
    for (var i = 0; i < w.bands.length; i++) {
      var b = w.bands[i];
      if (s <= b.upTo) { d = b.base + (s - b.from) * b.rate; break; }
    }
    if (d > w.limit) d = w.limit;
    if (d > s) d = s;
    return d;
  }
  function bracketFor(Y, taxable) {
    var br = Y.brackets;
    for (var i = 0; i < br.length; i++) if (taxable <= br[i].upTo) return br[i];
    return br[br.length - 1];
  }
  function taxFor(Y, taxable) {
    if (taxable <= 0) return 0;
    var b = bracketFor(Y, taxable);
    return Math.max(0, Math.round(taxable * b.rate - b.ded));
  }
  function earnedCreditCap(Y, salary) {
    var bands = Y.earnedCredit.capBands;
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      if (salary <= b.upTo) return Math.max(b.floor, b.base - (salary - b.from) * b.slope);
    }
    var last = bands[bands.length - 1];
    return Math.max(last.floor, last.base - (salary - last.from) * last.slope);
  }

  var DEFAULTS = {
    taxYear: LATEST_YEAR,
    salary: 60000000, credit: 15600000, debit: 4800000, market: 2400000, culture: 1200000, cardKids: '1',
    pension: 4000000, irp: 2000000, rent: 8400000, medType: 'general', medical: 2000000,
    eduType: 'school', education: 3000000, donation: 0, childCredit: 1, birth: 'none', marriage: false
  };

  var state = {};
  function loadDefaults() {
    state = {};
    for (var k in DEFAULTS) state[k] = DEFAULTS[k];
  }
  loadDefaults();

  /* ---------- i18n strings used by the script ---------- */
  var T = {
    ko: {
      copied: '결과를 복사했습니다.', linkCopied: '공유 링크를 복사했습니다.', copyFail: '복사에 실패했습니다.',
      resetDone: '기본 예시로 초기화했습니다.', shareTail: '공유 링크',
      resTitle: '예상 절세·환급액', totalUnit: '지방소득세 포함',
      capBadge: '추정 한계세율 ', pensionBadge: '연금 공제율 ', rentBadge: '월세 공제율 ',
      captionPrefix: '카드 소득공제 절세', captionCredits: '세액공제 환급', captionSum: '합계',
      stCard: '카드 소득공제 절세액', stCardSub: function (c) { return '카드 소득공제 ' + c.cardDedTxt + ' 적용 전후 세액 차이 × 1.1 (한계세율 ' + c.margTxt + '%)'; },
      stPension: '연금저축·IRP 세액공제', stPensionSub: function (c) { return '공제대상 ' + c.deductibleTxt + ' × ' + c.pensionPctTxt + '% (국세 ' + c.pensionNatTxt + ' + 지방 ' + c.pensionLocTxt + ')'; },
      stRent: '월세 세액공제', stRentSub: function (c) { return (c.rent > 0 && c.rentEligible) ? ('월세 ' + c.rentBaseTxt + ' × ' + c.rentPctTxt + '%') : (c.rent > 0 ? '총급여 8,000만 초과로 대상 아님' : '월세 입력 없음'); },
      stMed: '의료비 세액공제', stMedSub: function (c) { return '문턱 ' + c.medThresholdTxt + ' 초과 ' + c.medBaseTxt + ' × 15%'; },
      stEdu: '교육비 세액공제', stEduSub: function (c) { return '공제대상 ' + c.eduBaseTxt + ' × 15%'; },
      stDon: '기부금 세액공제', stDonSub: function (c) { return c.donation > 0 ? ('1,000만 이하 15% · 초과 30%') : '기부금 입력 없음'; },
      stFamily: '자녀·출산·혼인 세액공제', stFamilySub: function (c) { return '자녀 ' + c.childCreditTxt + ' + 출산·입양 ' + c.birthTxt + ' + 혼인 ' + c.marriageTxt; },
      stRoom: '세액공제 여력 (추정)', stRoomSub: function (c) { return '산출세액 ' + c.outputTaxTxt + ' − 근로소득세액공제 ' + c.earnedCreditTxt; },
      gaugeCard: '카드 소득공제 한도 사용률', gaugeCardVal: function (c) { return c.gaugeCardTxt + '% · ' + c.cardDedTxt + ' / 한도 ' + c.cardLimitTxt; },
      gaugePension: '연금저축·IRP 세액공제 한도 사용률', gaugePensionVal: function (c) { return c.gaugePensionTxt + '% · ' + c.deductibleTxt + ' / 900만'; },
      gaugeRent: '월세 세액공제 한도 사용률', gaugeRentVal: function (c) { return c.gaugeRentTxt + '% · ' + c.rentBaseTxt + ' / 1,000만'; },
      nThresh: function (c) { return '카드·현금 사용액 합계 ' + c.totalSpendTxt + '가 최저사용금액(총급여 25%) ' + c.thresholdTxt + ' 이하라 카드 소득공제는 0원입니다. 문턱을 넘긴 금액부터 공제가 시작됩니다.'; },
      nCardLimit: function (c) { return '카드 소득공제가 한도에서 잘렸습니다(기본 ' + c.cardBaseLimitTxt + ', 추가 ' + c.cardExtraLimitTxt + '까지). 기본한도를 넘는 금액은 전통시장·대중교통·문화체육 공제분만 추가한도 안에서 인정됩니다.'; },
      nPension: function (c) { return '연금저축·IRP 한도를 넘는 ' + c.pensionExcessTxt + '은 세액공제 대상이 아닙니다. 연금저축은 600만 원, 합산 900만 원까지입니다.'; },
      nRentLimit: '총급여가 8,000만 원을 넘어 월세 세액공제 대상이 아닙니다(입력한 월세는 0원으로 반영).',
      nRentCap: function (c) { return '월세액이 연 1,000만 원 한도를 넘어 ' + c.rentBaseTxt + ' 기준으로 계산했습니다.'; },
      nMedThresh: function (c) { return '의료비 ' + c.medicalTxt + '가 총급여 3% 문턱(' + c.medThresholdTxt + ')에 못 미쳐 의료비 세액공제는 0원입니다. 안경·콘택트렌즈(1인당 50만)와 산후조리원(출산 1회 200만)도 의료비에 합산해 보세요.'; },
      nMedCap: function () { return '일반 부양가족 의료비는 연 700만 원 한도입니다. 본인·6세 이하·65세 이상·장애인 의료비(한도 없음)는 유형을 바꿔 계산하세요.'; },
      nEduCap: function (c) { return '교육비 한도가 적용돼 ' + c.eduBaseTxt + ' 기준으로 계산했습니다(취학 전·초중고 1명당 300만, 대학생 1명당 900만).'; },
      nCapped: function (c) { return '세액공제 합계 ' + c.creditsRawTxt + '이 추정 세액공제 여력 ' + c.creditRoomTxt + '을 넘어 ' + c.creditsNatTxt + '까지만 반영했습니다. 세액공제는 결정세액 한도 내에서만 적용됩니다.'; },
      nNoInput: '값을 입력하면 카드 소득공제 절세액과 세액공제 환급액을 바로 계산합니다.',
      nInfo: function (c) { return '총급여 ' + c.salaryTxt + ' 기준 추정 과세표준 ' + c.taxableTxt + '·한계세율 ' + c.margTxt + '%로 계산했습니다. 카드 소득공제는 소득공제라서 한계세율만큼, 세액공제는 지방소득세 10%를 더해 1.1배로 반영합니다.'; },
      cmpNow: '지금 입력대로', cmpNowTag: '현재 구성', cmpCard: '카드 배분 최적화 (전통시장·대중교통)', cmpCardTag: '신용카드 문턱 + 나머지 40%',
      cmpPension: '연금저축·IRP 900만 원 채우기', cmpPensionTag: '연금저축 600만 + IRP 300만', cmpAll: '카드 + 연금 모두', cmpAllTag: '전체 최적화',
      cmpRowsCard: '카드 소득공제 절세', cmpRowsCredits: '세액공제 환급', cmpRowsTotal: '합계', cmpRowsDiff: '지금보다 더 돌려받기',
      cmpNote: function (c) { return '지금 입력대로는 연간 ' + c.totalTxt + '을 아낍니다. 카드 배분을 최적화하면 ' + c.bestGainTxt + '을 더 돌려받을 수 있고, 연금저축·IRP를 900만 원까지 채우면 ' + c.pensionGainTxt + '이 더해집니다(총급여 5,500만 원 이하 16.5%·초과 13.2%).'; },
      chartTitle: '카드 소득공제 황금비율 — 같은 사용액, 이렇게 나누면 더 돌려받습니다',
      chartDesc: '신용카드 사용액은 문턱(총급여 25%)을 채우는 데만 쓰고, 문턱을 넘는 금액은 공제율이 높은 전통시장·대중교통(40%)이나 체크카드·현금영수증(30%)으로 채우는 것이 황금비율입니다. 아래 그래프는 같은 총 사용액을 다시 배분했을 때의 공제액을 비교합니다.',
      chartUse: '내 사용 구성', chartGoldMarket: '황금비율 ① 신용카드 문턱 + 전통시장·대중교통', chartGoldCheck: '황금비율 ② 신용카드 문턱 + 체크·현금',
      chartDed: '카드 소득공제액 비교', chartMe: '내 구성', chartGain: '공제액 증가', chartLegendCredit: '신용카드 15%', chartLegendDebit: '체크·현금 30%', chartLegendMarket: '전통시장·대중교통 40%', chartLegendCulture: '문화체육 30%',
      chartCap: '한도 ', chartThresholdShort: '문턱 ', chartPer: '총 사용액 ',
      tblHead: '총급여', tblHeadRate: '연금·월세 공제율', tblHeadThresh: '카드 문턱 (25%)', tblHeadLimit: '카드 기본한도', tblHeadTotal: '예상 절세·환급액 (지방세 포함)', tblNow: '현재',
      tblNote: '같은 카드·연금·월세·의료비·교육비 입력값에서 총급여만 바꿔 계산했습니다. 총급여 5,500만 원, 7,000만 원, 8,000만 원 경계에서 공제율과 한도가 달라집니다.',
      sumLines: function (c) {
        return [
          '총급여: ' + c.salaryExact + ' · 추정 한계세율 ' + c.margTxt + '%',
          '카드 소득공제: ' + c.cardDedExact + ' → 절세 ' + c.cardSaveExact,
          '연금저축·IRP: 공제대상 ' + c.deductibleExact + ' → 환급 ' + c.pensionExact,
          '월세: ' + c.rentBaseExact + ' → 환급 ' + c.rentExact,
          '의료비: 공제대상 ' + c.medBaseExact + ' → 환급 ' + c.medExact,
          '교육비: 공제대상 ' + c.eduBaseExact + ' → 환급 ' + c.eduExact,
          '기부금: 환급 ' + c.donExact + ' · 자녀·출산·혼인: ' + c.familyExact,
          '세액공제 환급 합계(지방세 포함): ' + c.creditsTotalExact,
          '예상 절세·환급액 합계: ' + c.totalExact
        ];
      }
    },
    en: {
      copied: 'Result copied.', linkCopied: 'Share link copied.', copyFail: 'Copy failed.',
      resetDone: 'Reset to the example values.', shareTail: 'Share link',
      resTitle: 'Estimated tax saved / refund', totalUnit: 'incl. local income tax',
      capBadge: 'Est. marginal rate ', pensionBadge: 'Pension credit ', rentBadge: 'Rent credit ',
      captionPrefix: 'Card deduction saving', captionCredits: 'Tax credits', captionSum: 'Total',
      stCard: 'Credit-card income deduction saving', stCardSub: function (c) { return 'Tax before vs after the ' + c.cardDedTxt + ' deduction × 1.1 (marginal ' + c.margTxt + '%)'; },
      stPension: 'Pension savings · IRP credit', stPensionSub: function (c) { return 'Eligible ' + c.deductibleTxt + ' × ' + c.pensionPctTxt + '% (national ' + c.pensionNatTxt + ' + local ' + c.pensionLocTxt + ')'; },
      stRent: 'Housing rent tax credit', stRentSub: function (c) { return (c.rent > 0 && c.rentEligible) ? ('Rent ' + c.rentBaseTxt + ' × ' + c.rentPctTxt + '%') : (c.rent > 0 ? 'Not eligible above ₩80M salary' : 'No rent entered'); },
      stMed: 'Medical expense credit', stMedSub: function (c) { return 'Above 3% threshold ' + c.medThresholdTxt + ': ' + c.medBaseTxt + ' × 15%'; },
      stEdu: 'Education expense credit', stEduSub: function (c) { return 'Eligible ' + c.eduBaseTxt + ' × 15%'; },
      stDon: 'Donation credit', stDonSub: function (c) { return c.donation > 0 ? ('15% up to ₩10M · 30% above') : 'No donation entered'; },
      stFamily: 'Child · birth · marriage credits', stFamilySub: function (c) { return 'Child ' + c.childCreditTxt + ' + birth ' + c.birthTxt + ' + marriage ' + c.marriageTxt; },
      stRoom: 'Tax-credit room (est.)', stRoomSub: function (c) { return 'Computed tax ' + c.outputTaxTxt + ' − earned-income credit ' + c.earnedCreditTxt; },
      gaugeCard: 'Card deduction limit used', gaugeCardVal: function (c) { return c.gaugeCardTxt + '% · ' + c.cardDedTxt + ' / limit ' + c.cardLimitTxt; },
      gaugePension: 'Pension credit limit used', gaugePensionVal: function (c) { return c.gaugePensionTxt + '% · ' + c.deductibleTxt + ' / ₩9M'; },
      gaugeRent: 'Rent credit limit used', gaugeRentVal: function (c) { return c.gaugeRentTxt + '% · ' + c.rentBaseTxt + ' / ₩10M'; },
      nThresh: function (c) { return 'Total card and cash spending (' + c.totalSpendTxt + ') is at or below the minimum-use threshold (25% of gross salary = ' + c.thresholdTxt + '), so the card deduction is ₩0. The deduction starts on spending above the threshold.'; },
      nCardLimit: function (c) { return 'The card deduction is capped (base ' + c.cardBaseLimitTxt + ', plus up to ' + c.cardExtraLimitTxt + ' extra). Above the base limit, only the traditional-market, transit and culture portion counts, within the extra limit.'; },
      nPension: function (c) { return c.pensionExcessTxt + ' above the pension limit is not eligible. The cap is ₩6M for pension savings alone and ₩9M combined with IRP.'; },
      nRentLimit: 'Gross salary is above ₩80M, so the housing rent tax credit is not available (rent counted as ₩0).',
      nRentCap: function (c) { return 'Annual rent is capped at ₩10M, so the credit is calculated on ' + c.rentBaseTxt + '.'; },
      nMedThresh: function (c) { return 'Medical spending (' + c.medicalTxt + ') is below the 3% floor (' + c.medThresholdTxt + '), so the medical credit is ₩0. Add glasses or contact lenses (up to ₩500K per person) and postpartum care (₩2M per birth).'; },
      nMedCap: function () { return 'Medical expenses of general dependents are capped at ₩7M a year. Switch the type for your own expenses or those of a child under 6, a person 65+ or a disabled dependent (no cap).'; },
      nEduCap: function (c) { return 'The education cap applied, so it is calculated on ' + c.eduBaseTxt + ' (₩3M per child in school, ₩9M per university student).'; },
      nCapped: function (c) { return 'Total credits of ' + c.creditsRawTxt + ' exceed the estimated tax-credit room of ' + c.creditRoomTxt + ', so only ' + c.creditsNatTxt + ' is applied. Credits cannot exceed the final tax due.'; },
      nNoInput: 'Enter your figures to see the card deduction saving and tax credits instantly.',
      nInfo: function (c) { return 'Based on gross salary ' + c.salaryTxt + ', estimated taxable income ' + c.taxableTxt + ' and a marginal rate of ' + c.margTxt + '%. The card deduction lowers taxable income (saves at the marginal rate); tax credits are multiplied by 1.1 to include the 10% local income tax.'; },
      cmpNow: 'As entered now', cmpNowTag: 'Current mix', cmpCard: 'Optimise card mix (traditional market · transit)', cmpCardTag: 'Credit card for the threshold + 40% for the rest',
      cmpPension: 'Fill pension · IRP to ₩9M', cmpPensionTag: '₩6M pension + ₩3M IRP', cmpAll: 'Card + pension both', cmpAllTag: 'Full optimisation',
      cmpRowsCard: 'Card deduction saving', cmpRowsCredits: 'Tax credits', cmpRowsTotal: 'Total', cmpRowsDiff: 'Extra refund vs now',
      cmpNote: function (c) { return 'Your current inputs save about ' + c.totalTxt + ' a year. Re-mixing card spending adds ' + c.bestGainTxt + ', and filling pension · IRP to ₩9M adds ' + c.pensionGainTxt + ' more (16.5% at gross salary ₩55M or less, 13.2% above).'; },
      chartTitle: 'Card deduction golden ratio — same spending, more back',
      chartDesc: 'Use credit-card spending only to clear the threshold (25% of gross salary). Everything above the threshold earns the most on traditional markets and public transit (40%), then debit cards and cash receipts (30%). The chart re-spends the same total and compares the deduction.',
      chartUse: 'Your spending mix', chartGoldMarket: 'Golden ratio ① credit for threshold + traditional market/transit', chartGoldCheck: 'Golden ratio ② credit for threshold + debit/cash',
      chartDed: 'Card deduction compared', chartMe: 'Your mix', chartGain: 'Extra deduction', chartLegendCredit: 'Credit card 15%', chartLegendDebit: 'Debit / cash 30%', chartLegendMarket: 'Traditional market · transit 40%', chartLegendCulture: 'Culture & sports 30%',
      chartCap: 'Limit ', chartThresholdShort: 'Threshold ', chartPer: 'Total spend ',
      tblHead: 'Gross salary', tblHeadRate: 'Pension · rent credit rate', tblHeadThresh: 'Card threshold (25%)', tblHeadLimit: 'Card base limit', tblHeadTotal: 'Est. tax saved / refund (incl. local)', tblNow: 'Now',
      tblNote: 'Only gross salary is changed; all other inputs stay the same. The credit rates and limits change around gross salary ₩55M, ₩70M and ₩80M.',
      sumLines: function (c) {
        return [
          'Gross salary: ' + c.salaryExact + ' · est. marginal rate ' + c.margTxt + '%',
          'Card income deduction: ' + c.cardDedExact + ' → saving ' + c.cardSaveExact,
          'Pension · IRP: eligible ' + c.deductibleExact + ' → credit ' + c.pensionExact,
          'Rent: ' + c.rentBaseExact + ' → credit ' + c.rentExact,
          'Medical: eligible ' + c.medBaseExact + ' → credit ' + c.medExact,
          'Education: eligible ' + c.eduBaseExact + ' → credit ' + c.eduExact,
          'Donation: ' + c.donExact + ' · child/birth/marriage: ' + c.familyExact,
          'Tax credits total (incl. local): ' + c.creditsTotalExact,
          'Estimated tax saved / refund total: ' + c.totalExact
        ];
      }
    },
    ja: {
      copied: '結果をコピーしました。', linkCopied: '共有リンクをコピーしました。', copyFail: 'コピーに失敗しました。',
      resetDone: '例の値にリセットしました。', shareTail: '共有リンク',
      resTitle: '節税・還付の目安', totalUnit: '住民税（地方所得税）込み',
      capBadge: '推定限界税率 ', pensionBadge: '年金控除率 ', rentBadge: '家賃控除率 ',
      captionPrefix: 'カード所得控除の節税', captionCredits: '税額控除の還付', captionSum: '合計',
      stCard: 'カード所得控除の節税額', stCardSub: function (c) { return 'カード所得控除 ' + c.cardDedTxt + ' の適用前後の税額差 × 1.1（限界税率 ' + c.margTxt + '%）'; },
      stPension: '年金貯蓄・IRP の税額控除', stPensionSub: function (c) { return '控除対象 ' + c.deductibleTxt + ' × ' + c.pensionPctTxt + '%（国税 ' + c.pensionNatTxt + ' ＋ 地方 ' + c.pensionLocTxt + '）'; },
      stRent: '家賃の税額控除', stRentSub: function (c) { return (c.rent > 0 && c.rentEligible) ? ('家賃 ' + c.rentBaseTxt + ' × ' + c.rentPctTxt + '%') : (c.rent > 0 ? '総給与8,000万超で対象外' : '家賃の入力なし'); },
      stMed: '医療費の税額控除', stMedSub: function (c) { return '3%の壁 ' + c.medThresholdTxt + ' 超 ' + c.medBaseTxt + ' × 15%'; },
      stEdu: '教育費の税額控除', stEduSub: function (c) { return '控除対象 ' + c.eduBaseTxt + ' × 15%'; },
      stDon: '寄付金の税額控除', stDonSub: function (c) { return c.donation > 0 ? ('1,000万以下 15%・超過分 30%') : '寄付金の入力なし'; },
      stFamily: '子ども・出産・結婚の税額控除', stFamilySub: function (c) { return '子ども ' + c.childCreditTxt + ' ＋ 出産・養子 ' + c.birthTxt + ' ＋ 結婚 ' + c.marriageTxt; },
      stRoom: '税額控除の枠（推定）', stRoomSub: function (c) { return '算出税額 ' + c.outputTaxTxt + ' − 勤労所得税額控除 ' + c.earnedCreditTxt; },
      gaugeCard: 'カード所得控除の限度使用率', gaugeCardVal: function (c) { return c.gaugeCardTxt + '% · ' + c.cardDedTxt + ' / 限度 ' + c.cardLimitTxt; },
      gaugePension: '年金貯蓄・IRP 控除限度の使用率', gaugePensionVal: function (c) { return c.gaugePensionTxt + '% · ' + c.deductibleTxt + ' / 900万'; },
      gaugeRent: '家賃控除限度の使用率', gaugeRentVal: function (c) { return c.gaugeRentTxt + '% · ' + c.rentBaseTxt + ' / 1,000万'; },
      nThresh: function (c) { return 'カード・現金の使用合計 ' + c.totalSpendTxt + ' が最低使用額（総給与の25%）' + c.thresholdTxt + ' 以下のため、カード所得控除は0ウォンです。最低使用額を超えた分から控除されます。'; },
      nCardLimit: function (c) { return 'カード所得控除が限度で止まっています（基本 ' + c.cardBaseLimitTxt + '、追加 ' + c.cardExtraLimitTxt + ' まで）。基本限度を超える分は、伝統市場・公共交通・文化スポーツの控除分だけが追加限度内で認められます。'; },
      nPension: function (c) { return '控除限度を超える ' + c.pensionExcessTxt + ' は税額控除の対象外です。年金貯蓄は600万ウォン、IRP と合わせて900万ウォンまでです。'; },
      nRentLimit: '総給与が8,000万ウォンを超えるため、家賃の税額控除の対象外です（家賃は0として計算）。',
      nRentCap: function (c) { return '家賃は年間1,000万ウォンが限度のため、' + c.rentBaseTxt + ' で計算しました。'; },
      nMedThresh: function (c) { return '医療費 ' + c.medicalTxt + ' が総給与3%の壁（' + c.medThresholdTxt + '）を超えないため、医療費控除は0ウォンです。メガネ・コンタクト（1人年50万）や産後ケア施設（出産1回200万）も合算してみてください。'; },
      nMedCap: function () { return '一般の扶養家族の医療費は年700万ウォンが限度です。本人・6歳以下・65歳以上・障害者の医療費（限度なし）は区分を切り替えてください。'; },
      nEduCap: function (c) { return '教育費の限度が適用され、' + c.eduBaseTxt + ' で計算しました（就学前・小中高は1人年300万、大学生は1人年900万）。'; },
      nCapped: function (c) { return '税額控除の合計 ' + c.creditsRawTxt + ' が推定控除枠 ' + c.creditRoomTxt + ' を超えるため、' + c.creditsNatTxt + ' までしか反映していません。税額控除は決定税額の範囲内だけです。'; },
      nNoInput: '金額を入力すると、カード所得控除の節税と税額控除の還付をすぐに計算します。',
      nInfo: function (c) { return '総給与 ' + c.salaryTxt + ' から推定した課税標準 ' + c.taxableTxt + '・限界税率 ' + c.margTxt + '% で計算しました。カード所得控除は所得控除なので限界税率分、税額控除は地方所得税10%を足して1.1倍で反映しています。'; },
      cmpNow: 'いまの入力のまま', cmpNowTag: '現在の構成', cmpCard: 'カード配分の最適化（伝統市場・公共交通）', cmpCardTag: 'クレカで壁を埋め、残りは40%',
      cmpPension: '年金貯蓄・IRP を900万まで埋める', cmpPensionTag: '年金貯蓄600万＋IRP 300万', cmpAll: 'カード＋年金 両方', cmpAllTag: '全体最適化',
      cmpRowsCard: 'カード所得控除の節税', cmpRowsCredits: '税額控除の還付', cmpRowsTotal: '合計', cmpRowsDiff: '今より多く戻る額',
      cmpNote: function (c) { return '現在の入力では年間 ' + c.totalTxt + ' の節税です。カード配分の最適化で ' + c.bestGainTxt + '、年金貯蓄・IRP を900万まで埋めると ' + c.pensionGainTxt + ' さらに増えます（総給与5,500万以下は16.5%、超は13.2%）。'; },
      chartTitle: 'カード所得控除の黄金比率 — 同じ使用額で、もっと戻る',
      chartDesc: 'クレジットカードは最低使用額（総給与の25%）を埋めるためだけに使い、それを超える分は控除率の高い伝統市場・公共交通（40%）やデビットカード・現金領収書（30%）で払うのが黄金比率です。同じ総額を配分し直したときの控除額を比べます。',
      chartUse: 'いまの使用構成', chartGoldMarket: '黄金比率① クレカで壁＋伝統市場・公共交通', chartGoldCheck: '黄金比率② クレカで壁＋デビット・現金',
      chartDed: 'カード所得控除額の比較', chartMe: 'いまの構成', chartGain: '控除額の増加', chartLegendCredit: 'クレジット 15%', chartLegendDebit: 'デビット・現金 30%', chartLegendMarket: '伝統市場・公共交通 40%', chartLegendCulture: '文化・スポーツ 30%',
      chartCap: '限度 ', chartThresholdShort: '壁 ', chartPer: '総使用額 ',
      tblHead: '総給与', tblHeadRate: '年金・家賃の控除率', tblHeadThresh: 'カードの壁（25%）', tblHeadLimit: 'カード基本限度', tblHeadTotal: '節税・還付の目安（地方税込）', tblNow: '現在',
      tblNote: 'ほかの入力はそのままで総給与だけを変えて計算しました。総給与5,500万・7,000万・8,000万ウォンの境目で控除率と限度が変わります。',
      sumLines: function (c) {
        return [
          '総給与: ' + c.salaryExact + ' · 推定限界税率 ' + c.margTxt + '%',
          'カード所得控除: ' + c.cardDedExact + ' → 節税 ' + c.cardSaveExact,
          '年金貯蓄・IRP: 控除対象 ' + c.deductibleExact + ' → 還付 ' + c.pensionExact,
          '家賃: ' + c.rentBaseExact + ' → 還付 ' + c.rentExact,
          '医療費: 控除対象 ' + c.medBaseExact + ' → 還付 ' + c.medExact,
          '教育費: 控除対象 ' + c.eduBaseExact + ' → 還付 ' + c.eduExact,
          '寄付金: ' + c.donExact + ' · 子ども・出産・結婚: ' + c.familyExact,
          '税額控除の還付合計（地方税込）: ' + c.creditsTotalExact,
          '節税・還付の目安合計: ' + c.totalExact
        ];
      }
    }
  }[MODE];

  /* ---------- formatting ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function clamp(v, lo, hi) { if (v < lo) return lo; if (v > hi) return hi; return v; }
  function group(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtNum(v, dec) {
    dec = dec == null ? 0 : dec;
    var neg = v < 0;
    v = Math.abs(v);
    var p = Math.pow(10, dec);
    var r = Math.round(v * p) / p;
    var parts = r.toFixed(dec).split('.');
    var out = group(parts[0]);
    if (parts[1]) { var f = parts[1].replace(/0+$/, ''); if (f) out += '.' + f; }
    return (neg ? '-' : '') + out;
  }
  function trimNum(v) { return String(Math.round(v * 1000) / 1000); }

  function fmtExact(v) {
    var a = Math.round(v);
    var sign = a < 0 ? '-' : '';
    a = Math.abs(a);
    if (MODE === 'ko') return sign + fmtNum(a, 0) + '원';
    if (MODE === 'en') return sign + '₩' + fmtNum(a, 0);
    return sign + fmtNum(a, 0) + 'ウォン';
  }
  function fmtCompact(v) {
    var a = Math.abs(Math.round(v));
    var sign = v < 0 ? '-' : '';
    if (MODE === 'ko') {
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
    if (MODE === 'en') {
      if (a >= 1000000) return sign + '₩' + fmtNum(a / 1000000, 2) + 'M';
      if (a >= 10000) return sign + '₩' + fmtNum(a / 1000, 0) + 'K';
      return sign + '₩' + fmtNum(a, 0);
    }
    if (a >= 100000000) {
      var oku = Math.floor(a / 100000000);
      var man2 = Math.round((a - oku * 100000000) / 10000);
      if (man2 >= 10000) { oku += 1; man2 = 0; }
      return sign + oku + '億' + (man2 ? fmtNum(man2, 0) + '万ウォン' : 'ウォン');
    }
    if (a >= 10000000) return sign + fmtNum(a / 10000, 0) + '万ウォン';
    if (a >= 10000) return sign + fmtNum(a / 10000, 1) + '万ウォン';
    return sign + fmtNum(a, 0) + 'ウォン';
  }
  function fmtShort(v) {
    var a = Math.abs(Math.round(v));
    var sign = v < 0 ? '-' : '';
    if (MODE === 'ko') {
      if (a >= 100000000) return sign + fmtNum(a / 100000000, a >= 1000000000 ? 0 : 1) + '억';
      if (a >= 10000) return sign + fmtNum(a / 10000, a >= 1000000 ? 1 : 0) + '만';
      return sign + fmtNum(a, 0) + '원';
    }
    if (MODE === 'en') {
      if (a >= 1000000) return sign + '₩' + fmtNum(a / 1000000, a >= 10000000 ? 1 : 2) + 'M';
      if (a >= 1000) return sign + '₩' + fmtNum(a / 1000, a >= 100000 ? 0 : 1) + 'K';
      return sign + '₩' + fmtNum(a, 0);
    }
    if (a >= 100000000) return sign + fmtNum(a / 100000000, a >= 1000000000 ? 0 : 2) + '億';
    if (a >= 10000) return sign + fmtNum(a / 10000, a >= 10000000 ? 0 : 1) + '万';
    return sign + fmtNum(a, 0) + 'ウォン';
  }
  function money(v) {
    var exact = fmtExact(v);
    var comp = fmtCompact(v);
    if (comp === exact || MODE === 'en') return '<span class="js-main">' + exact + '</span>';
    return '<span class="js-main">' + comp + '</span><small class="js-sub">' + exact + '</small>';
  }

  /* ---------- card income deduction (조특법 §126의2) — all numbers from the year block ---------- */
  function cardCompute(Y, salary, credit, debit, market, culture, cardKids) {
    var CARD = Y.card;
    var low = salary <= CARD.salarySplit;
    var kids = cardKids >= 2 ? 2 : (cardKids >= 1 ? 1 : 0);
    var S = low ? credit : credit + culture;  // >70M: culture counts as credit-card usage
    var D = debit;
    var C = low ? culture : 0;
    var T = market;                           // traditional market + public transit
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
    var extraAvail = eligible > baseLimit ? Math.min(special, eligible - baseLimit) : 0;
    var extra = Math.min(extraAvail, extraLimit);
    var ded = base + extra;
    return {
      low: low, kids: kids, S: S, D: D, C: C, T: T, total: total, M: M, G: G, sub: sub,
      eligible: eligible, baseLimit: baseLimit, extraLimit: extraLimit, base: base, extra: extra,
      ded: ded, hitLimit: eligible > ded + 0.5
    };
  }

  function cardGolden(Y, salary, totalSpend, cardKids, kind) {
    var M = salary * Y.card.thresholdRate;
    var credit = Math.min(totalSpend, M);
    var rest = Math.max(0, totalSpend - credit);
    if (kind === 'market') return cardCompute(Y, salary, credit, 0, rest, 0, cardKids);
    return cardCompute(Y, salary, credit, rest, 0, 0, cardKids);
  }

  /* ---------- full calculation (salary may be overridden for the table) ---------- */
  function computeWith(subState, salaryOverride) {
    var s = subState;
    var Y = TAX_YEARS[s.taxYear] || TAX_YEARS[LATEST_YEAR];
    var salary = Math.max(0, Math.round(salaryOverride != null ? salaryOverride : num(s.salary)));
    var credit = Math.max(0, num(s.credit));
    var debit = Math.max(0, num(s.debit));
    var market = Math.max(0, num(s.market));
    var culture = Math.max(0, num(s.culture));
    var cardKids = parseInt(s.cardKids, 10) || 0;
    var pension = Math.max(0, num(s.pension));
    var irp = Math.max(0, num(s.irp));
    var rent = Math.max(0, num(s.rent));
    var medical = Math.max(0, num(s.medical));
    var education = Math.max(0, num(s.education));
    var donation = Math.max(0, num(s.donation));
    var childCreditN = clamp(Math.round(num(s.childCredit)), 0, 10);
    var birth = s.birth || 'none';
    var marriage = !!s.marriage;
    var medType = s.medType === 'unlimited' ? 'unlimited' : 'general';
    var eduType = s.eduType === 'college' ? 'college' : (s.eduType === 'self' ? 'self' : 'school');

    var card = cardCompute(Y, salary, credit, debit, market, culture, cardKids);

    /* estimate taxable income -> marginal rate -> tax-credit room */
    var earned = earnedDeduction(Y, salary);
    var nps = Math.min(salary, Y.social.npsMonthCap * 12) * Y.social.npsRate;
    var social = Math.round(nps + salary * Y.social.healthRate + salary * Y.social.employRate);
    var birthChild = birth === 'none' ? 0 : 1;
    var dependents = childCreditN + birthChild;
    var basic = Y.basicDeduction * (1 + dependents);
    var taxable = Math.max(0, salary - earned - basic - social - card.ded);
    var br = bracketFor(Y, taxable);
    var marginal = br.rate;
    var outputTax = taxFor(Y, taxable);

    var EC = Y.earnedCredit;
    var earnedCap = earnedCreditCap(Y, salary);
    /* Tax after the earned-income credit, for any taxable-income level.
       Comparing this with and without the card deduction prices the deduction
       correctly even when it crosses a bracket boundary, where simply
       multiplying by the marginal rate would understate the saving. */
    var netTaxFor = function (taxableIn) {
      var out = taxFor(Y, taxableIn);
      var raw = out <= EC.threshold ? out * EC.rateLow : EC.base + (out - EC.threshold) * EC.rateHigh;
      var earned = Math.min(out, Math.round(raw), Math.round(earnedCap));
      return out - earned;
    };
    var earnedCreditRaw = outputTax <= EC.threshold ? outputTax * EC.rateLow : EC.base + (outputTax - EC.threshold) * EC.rateHigh;
    var earnedCredit = Math.min(outputTax, Math.round(earnedCreditRaw), Math.round(earnedCap));
    var creditRoom = Math.max(0, outputTax - earnedCredit);

    var salaryLow = salary <= Y.pension.salarySplit;

    /* pension savings + IRP */
    var pensionUsed = Math.min(pension, Y.pension.cap);
    var irpUsed = Math.min(irp, Math.max(0, Y.pension.totalCap - pensionUsed));
    var deductible = pensionUsed + irpUsed;
    var pensionExcess = Math.max(0, pension + irp - deductible);
    var pensionNatRate = salaryLow ? Y.pension.natLow : Y.pension.natHigh;
    var pensionNat = Math.round(deductible * pensionNatRate);
    var pensionPct = Math.round(pensionNatRate * 1000 * (1 + Y.localRate)) / 10;

    /* rent */
    var rentEligible = salary <= Y.rent.salaryLimit;
    var rentRate = salaryLow ? Y.rent.rateLow : Y.rent.rateHigh;
    var rentBase = Math.min(rent, Y.rent.cap);
    var rentNat = rentEligible ? Math.round(rentBase * rentRate) : 0;
    var rentPct = rentEligible ? Math.round(rentRate * 1000) / 10 : 0;

    /* medical */
    var medThreshold = salary * Y.medical.thresholdRate;
    var medExcess = Math.max(0, medical - medThreshold);
    var medBase = medType === 'unlimited' ? medExcess : Math.min(medExcess, Y.medical.generalCap);
    var medNat = Math.round(medBase * Y.medical.rate);

    /* education */
    var eduCap = eduType === 'school' ? Y.education.schoolCap : (eduType === 'college' ? Y.education.collegeCap : Infinity);
    var eduBase = Math.min(education, eduCap);
    var eduNat = Math.round(eduBase * Y.education.rate);

    /* donation */
    var donNat = Math.round(Math.min(donation, Y.donation.split) * Y.donation.low + Math.max(0, donation - Y.donation.split) * Y.donation.high);

    /* family credits */
    var childAmt;
    if (childCreditN <= 0) childAmt = 0;
    else if (childCreditN <= Y.childCredit.extraFrom) childAmt = Y.childCredit.amounts[childCreditN];
    else childAmt = Y.childCredit.amounts[Y.childCredit.extraFrom] + (childCreditN - Y.childCredit.extraFrom) * Y.childCredit.extraEach;
    var birthAmt = Y.birthCredit[birth] || 0;
    var marriageAmt = marriage ? Y.marriageCredit : 0;
    var familyNat = childAmt + birthAmt + marriageAmt;

    var creditsNatRaw = pensionNat + rentNat + medNat + eduNat + donNat + familyNat;
    var creditsNat = Math.min(creditsNatRaw, creditRoom);
    var creditsCapped = creditsNatRaw > creditRoom;

    var cardSave = Math.round(Math.max(0, netTaxFor(taxable + card.ded) - creditRoom) * (1 + Y.localRate));
    var creditsTotal = Math.round(creditsNat * (1 + Y.localRate));
    var total = cardSave + creditsTotal;

    var cardLimit = card.baseLimit + card.extraLimit;
    return {
      taxYear: s.taxYear || LATEST_YEAR, Y: Y,
      salary: salary, credit: credit, debit: debit, market: market, culture: culture, cardKids: cardKids,
      pension: pension, irp: irp, rent: rent, medical: medical, education: education, donation: donation,
      childCreditN: childCreditN, birth: birth, marriage: marriage, medType: medType, eduType: eduType,
      card: card, earned: earned, social: social, basic: basic, taxable: taxable,
      marginal: marginal, marginalPct: Math.round(marginal * 1000) / 10,
      outputTax: outputTax, earnedCredit: earnedCredit, creditRoom: creditRoom,
      salaryLow: salaryLow, pensionUsed: pensionUsed, irpUsed: irpUsed, deductible: deductible,
      pensionExcess: pensionExcess, pensionNat: pensionNat, pensionPct: pensionPct,
      pensionLoc: Math.round(pensionNat * Y.localRate), pensionCredit: Math.round(pensionNat * (1 + Y.localRate)),
      rentEligible: rentEligible, rentRate: rentRate, rentBase: rentBase, rentNat: rentNat, rentPct: rentPct,
      rentCredit: Math.round(rentNat * (1 + Y.localRate)),
      medThreshold: medThreshold, medExcess: medExcess, medBase: medBase, medNat: medNat,
      medCredit: Math.round(medNat * (1 + Y.localRate)),
      eduCap: eduCap, eduBase: eduBase, eduNat: eduNat, eduCredit: Math.round(eduNat * (1 + Y.localRate)),
      donNat: donNat, donCredit: Math.round(donNat * (1 + Y.localRate)),
      childAmt: childAmt, birthAmt: birthAmt, marriageAmt: marriageAmt, familyNat: familyNat,
      familyCredit: Math.round(familyNat * (1 + Y.localRate)),
      creditsNatRaw: creditsNatRaw, creditsNat: creditsNat, creditsCapped: creditsCapped,
      creditsTotal: creditsTotal, cardSave: cardSave, total: total,
      gaugeCard: cardLimit > 0 ? clamp(card.ded / cardLimit * 100, 0, 100) : 0,
      gaugePension: clamp(deductible / Y.pension.totalCap * 100, 0, 100),
      gaugeRent: rentEligible ? clamp(rentBase / Y.rent.cap * 100, 0, 100) : 0,
      cardLimit: cardLimit
    };
  }

  function compute(override) {
    return computeWith(state, override);
  }

  var calcCache = null;
  function render() { calcCache = compute(); paint(calcCache); }

  /* ---------- result rendering ---------- */
  function cmpCard(tag, total, sub, rows, isCur) {
    var h = '<div class="compare-card is-static' + (isCur ? ' is-current' : '') + '">';
    h += '<span class="compare-years">' + esc(tag) + '</span>';
    h += '<strong class="compare-total">' + money(total) + '</strong>';
    if (sub) h += '<span class="compare-real">' + esc(sub) + '</span>';
    h += '<div class="compare-rows">';
    rows.forEach(function (row) {
      h += '<div class="compare-row"><span class="ck">' + esc(row[0]) + '</span><span class="cv' + (row[2] ? ' ' + row[2] : '') + '">' + row[1] + '</span></div>';
    });
    h += '</div></div>';
    return h;
  }

  function svgText(x, y, txt, opts) {
    opts = opts || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (opts.size || 10.5) + '" fill="' + (opts.fill || 'var(--text-2)') +
      '" text-anchor="' + (opts.anchor || 'start') + '" font-weight="' + (opts.weight || '400') + '">' + esc(txt) + '</text>';
  }

  /* golden-ratio bar chart (pure SVG) */
  function cardChartSVG(c) {
    var total = c.card.total;
    var goldMarket = cardGolden(c.Y, c.salary, total, c.cardKids, 'market');
    var goldCheck = cardGolden(c.Y, c.salary, total, c.cardKids, 'check');
    var W = 360;
    var maxAmt = Math.max(total, 1);
    var segs = [
      { key: 'S', val: c.card.S, color: 'var(--accent)', label: T.chartLegendCredit },
      { key: 'D', val: c.card.D, color: 'var(--accent-2)', label: T.chartLegendDebit },
      { key: 'T', val: c.card.T, color: 'var(--profit)', label: T.chartLegendMarket },
      { key: 'C', val: c.card.C, color: 'var(--warn)', label: T.chartLegendCulture }
    ];
    var x0 = 86, bw = 258;
    var H = 430;
    var h = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(T.chartDed) + '">';

    h += svgText(0, 12, T.chartUse, { fill: 'var(--text)', size: 11.5, weight: 700 });

    var bars = [
      { label: 'A', name: T.chartMe, d: { S: c.card.S, D: c.card.D, T: c.card.T, C: c.card.C } },
      { label: 'B', name: T.chartGoldMarket, d: { S: goldMarket.S, D: goldMarket.D, T: goldMarket.T, C: goldMarket.C } },
      { label: 'C', name: T.chartGoldCheck, d: { S: goldCheck.S, D: goldCheck.D, T: goldCheck.T, C: goldCheck.C } }
    ];
    var y = 26;
    bars.forEach(function (b, idx) {
      var rowY = y + idx * 46;
      h += svgText(0, rowY + 12, b.label + ' · ' + (idx === 0 ? T.chartMe : (idx === 1 ? T.chartGoldMarket : T.chartGoldCheck)), { fill: 'var(--text)', size: 9.6, weight: 600 });
      var cx = x0;
      var i;
      var segArr = [b.d.S, b.d.D, b.d.T, b.d.C];
      var colors = ['var(--accent)', 'var(--accent-2)', 'var(--profit)', 'var(--warn)'];
      for (i = 0; i < 4; i++) {
        var v = segArr[i];
        if (v <= 0) continue;
        var w = Math.max(1, bw * v / maxAmt);
        h += '<rect x="' + cx.toFixed(1) + '" y="' + (rowY + 20) + '" width="' + w.toFixed(1) + '" height="16" rx="2" fill="' + colors[i] + '"></rect>';
        if (w > 30) {
          h += '<text x="' + (cx + w / 2).toFixed(1) + '" y="' + (rowY + 31.5) + '" font-size="8.6" fill="#fff" text-anchor="middle" font-weight="700">' + esc(fmtShort(v).replace(/^₩/, '')) + '</text>';
        }
        cx += w;
      }
          });
    /* threshold marker under bars */
    var tkx = x0 + bw * Math.min(1, c.card.M / maxAmt);
    h += '<line x1="' + tkx.toFixed(1) + '" y1="24" x2="' + tkx.toFixed(1) + '" y2="' + (20 + 3 * 46 - 2) + '" stroke="var(--danger)" stroke-width="1.2" stroke-dasharray="3 3"></line>';
    h += svgText(tkx + 4, 20 + 3 * 46 + 6, T.chartThresholdShort + fmtShort(c.card.M), { fill: 'var(--danger)', size: 9, weight: 600 });

    /* legend */
    var ly = 20 + 3 * 46 + 18;
    var lx = 0;
    segs.forEach(function (s) {
      var textW = 14 + 6 + (MODE === 'ko' ? s.label.length * 9.2 : s.label.length * 5.6);
      if (lx + textW > W) { lx = 0; ly += 16; }
      h += '<rect x="' + lx + '" y="' + (ly - 8) + '" width="9" height="9" rx="2" fill="' + s.color + '"></rect>';
      h += svgText(lx + 13, ly, s.label, { size: 9.4 });
      lx += textW + 10;
    });

    /* deduction comparison */
    var dy = ly + 30;
    h += svgText(0, dy, T.chartDed, { fill: 'var(--text)', size: 11.5, weight: 700 });
    var maxDed = Math.max(c.card.ded, goldMarket.ded, goldCheck.ded, 1);
    var items = [
      { name: T.chartMe, ded: c.card.ded, color: 'var(--accent)', gain: 0 },
      { name: T.chartGoldCheck, ded: goldCheck.ded, color: 'var(--accent-2)', gain: goldCheck.ded - c.card.ded },
      { name: T.chartGoldMarket, ded: goldMarket.ded, color: 'var(--profit)', gain: goldMarket.ded - c.card.ded }
    ];
    items.forEach(function (it, idx) {
      var rowY = dy + 12 + idx * 52;
      h += svgText(0, rowY + 11, it.name, { fill: 'var(--text)', size: 9.8, weight: 600 });
      var bw2 = 220 * it.ded / maxDed;
      h += '<rect x="' + x0 + '" y="' + (rowY + 17) + '" width="' + Math.max(1, bw2).toFixed(1) + '" height="18" rx="3" fill="' + it.color + '"></rect>';
      h += svgText(x0 + bw2 + 6, rowY + 30, fmtShort(it.ded), { fill: 'var(--text)', size: 10.2, weight: 700 });
      if (it.gain > 0) {
        h += svgText(x0, rowY + 46, '▲ ' + T.chartGain + '  +' + fmtShort(it.gain), { fill: 'var(--profit)', size: 9.2, weight: 600 });
      }
    });
    h += '</svg>';
    return h;
  }
  function paint(c) {
    var body = document.getElementById('summary-body');
    if (!body) return;
    var card = c.card;
    var html = '';

    var marginBadge = T.capBadge + fmtNum(c.marginalPct, 1) + '%';
    var pensionBadge = T.pensionBadge + fmtNum(c.pensionPct, 1) + '%';
    var rentBadge = c.rentEligible ? (T.rentBadge + fmtNum(c.rentPct, 1) + '%') : T.rentBadge + '—';
    html += '<div class="result-head"><span class="result-title">' + esc(T.resTitle) + '</span><span class="badges">';
    html += '<span class="badge">' + esc(c.Y.label[MODE]) + '</span>';
    html += '<span class="badge">' + esc(marginBadge) + '</span>';
    html += '<span class="badge">' + esc(pensionBadge) + '</span>';
    html += '<span class="badge">' + esc(rentBadge) + '</span>';
    html += '</span></div>';

    html += '<div class="result-total">' + money(c.total) + '</div>';
    html += '<p class="result-caption">' + esc(T.captionPrefix) + ' <b>' + esc(fmtCompact(c.cardSave)) + '</b> + ' + esc(T.captionCredits) +
      ' <b>' + esc(fmtCompact(c.creditsTotal)) + '</b> = ' + esc(T.captionSum) + ' <b>' + esc(fmtCompact(c.total)) + '</b> · ' + esc(T.totalUnit) + '</p>';

    html += '<dl class="stat-grid">';
    html += '<div class="stat"><dt>' + esc(T.stCard) + '</dt><dd class="profit-txt">' + money(c.cardSave) +
      '<span class="stat-sub">' + esc(T.stCardSub({ cardDedTxt: fmtShort(card.ded), margTxt: fmtNum(c.marginalPct, 1) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stPension) + '</dt><dd class="profit-txt">' + money(c.pensionCredit) +
      '<span class="stat-sub">' + esc(T.stPensionSub({ deductibleTxt: fmtShort(c.deductible), pensionPctTxt: fmtNum(c.pensionPct, 1), pensionNatTxt: fmtExact(c.pensionNat), pensionLocTxt: fmtExact(c.pensionLoc) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stRent) + '</dt><dd class="profit-txt">' + money(c.rentCredit) +
      '<span class="stat-sub">' + esc(T.stRentSub({ rent: c.rent, rentEligible: c.rentEligible, rentBaseTxt: fmtShort(c.rentBase), rentPctTxt: fmtNum(c.rentPct, 1) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stMed) + '</dt><dd class="profit-txt">' + money(c.medCredit) +
      '<span class="stat-sub">' + esc(T.stMedSub({ medThresholdTxt: fmtShort(c.medThreshold), medBaseTxt: fmtShort(c.medBase) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stEdu) + '</dt><dd class="profit-txt">' + money(c.eduCredit) +
      '<span class="stat-sub">' + esc(T.stEduSub({ eduBaseTxt: fmtShort(c.eduBase) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stDon) + '</dt><dd class="profit-txt">' + money(c.donCredit) +
      '<span class="stat-sub">' + esc(T.stDonSub({ donation: c.donation })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stFamily) + '</dt><dd class="profit-txt">' + money(c.familyCredit) +
      '<span class="stat-sub">' + esc(T.stFamilySub({ childCreditTxt: fmtShort(c.childAmt), birthTxt: fmtShort(c.birthAmt), marriageTxt: fmtShort(c.marriageAmt) })) + '</span></dd></div>';

    html += '<div class="stat"><dt>' + esc(T.stRoom) + '</dt><dd>' + money(c.creditRoom) +
      '<span class="stat-sub">' + esc(T.stRoomSub({ outputTaxTxt: fmtShort(c.outputTax), earnedCreditTxt: fmtShort(c.earnedCredit) })) + '</span></dd></div>';
    html += '</dl>';

    html += '<div class="gauge">';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeCard) + '</span><span class="gauge-val">' +
      esc(T.gaugeCardVal({ gaugeCardTxt: fmtNum(c.gaugeCard, 0), cardDedTxt: fmtShort(card.ded), cardLimitTxt: fmtShort(c.cardLimit) })) + '</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugeCard >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugeCard.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugePension) + '</span><span class="gauge-val">' +
      esc(T.gaugePensionVal({ gaugePensionTxt: fmtNum(c.gaugePension, 0), deductibleTxt: fmtShort(c.deductible) })) + '</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugePension >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugePension.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    if (c.rent > 0 && c.rentEligible) {
      html += '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + esc(T.gaugeRent) + '</span><span class="gauge-val">' +
        esc(T.gaugeRentVal({ gaugeRentTxt: fmtNum(c.gaugeRent, 0), rentBaseTxt: fmtShort(c.rentBase) })) + '</span></div>' +
        '<div class="gauge-track"><span class="gauge-fill ' + (c.gaugeRent >= 100 ? 'gauge-profit' : 'gauge-avg') + '" style="width:' + c.gaugeRent.toFixed(1) + '%"></span><i class="gauge-limit" style="left:100%"></i></div></div>';
    }
    html += '</div>';

    /* notices */
    if (card.total <= card.M && card.total > 0) {
      html += '<div class="notice notice-warn">' + esc(T.nThresh({ totalSpendTxt: fmtShort(card.total), thresholdTxt: fmtShort(card.M) })) + '</div>';
    } else if (card.total <= 0) {
      html += '<div class="notice notice-info">' + esc(T.nNoInput) + '</div>';
    } else if (card.hitLimit) {
      html += '<div class="notice notice-warn">' + esc(T.nCardLimit({ cardBaseLimitTxt: fmtShort(card.baseLimit), cardExtraLimitTxt: fmtShort(card.extraLimit) })) + '</div>';
    }
    if (c.pensionExcess > 0) html += '<div class="notice notice-warn">' + esc(T.nPension({ pensionExcessTxt: fmtShort(c.pensionExcess) })) + '</div>';
    if (!c.rentEligible && c.rent > 0) html += '<div class="notice notice-warn">' + esc(T.nRentLimit) + '</div>';
    if (c.rentEligible && c.rent > c.Y.rent.cap) html += '<div class="notice notice-info">' + esc(T.nRentCap({ rentBaseTxt: fmtShort(c.rentBase) })) + '</div>';
    if (c.medical > 0 && c.medBase <= 0 && c.medCredit <= 0) html += '<div class="notice notice-warn">' + esc(T.nMedThresh({ medicalTxt: fmtShort(c.medical), medThresholdTxt: fmtShort(c.medThreshold) })) + '</div>';
    if (c.medType === 'general' && c.medExcess > c.Y.medical.generalCap) html += '<div class="notice notice-info">' + esc(T.nMedCap()) + '</div>';
    if (c.eduType !== 'self' && c.education > c.eduCap) html += '<div class="notice notice-info">' + esc(T.nEduCap({ eduBaseTxt: fmtShort(c.eduBase) })) + '</div>';
    if (c.creditsCapped) html += '<div class="notice notice-warn">' + esc(T.nCapped({ creditsRawTxt: fmtShort(c.creditsNatRaw), creditRoomTxt: fmtShort(c.creditRoom), creditsNatTxt: fmtShort(c.creditsNat) })) + '</div>';
    html += '<div class="notice notice-info">' + esc(T.nInfo({ salaryTxt: fmtShort(c.salary), taxableTxt: fmtShort(c.taxable), margTxt: fmtNum(c.marginalPct, 1) })) + '</div>';

    body.innerHTML = html;

    /* compare cards */
    var wrap = document.getElementById('compare-body');
    if (wrap) {
      var totalSpend = card.total;
      var stCard = {};
      for (var k in state) stCard[k] = state[k];
      stCard.credit = Math.min(totalSpend, card.M); stCard.debit = 0; stCard.market = Math.max(0, totalSpend - stCard.credit); stCard.culture = 0;
      var cCard = computeWith(stCard);

      var stPen = {};
      for (var k2 in state) stPen[k2] = state[k2];
      stPen.pension = 6000000; stPen.irp = 3000000;
      var cPen = computeWith(stPen);

      var stAll = {};
      for (var k3 in stPen) stAll[k3] = stPen[k3];
      stAll.credit = stCard.credit; stAll.debit = stCard.debit; stAll.market = stCard.market; stAll.culture = stCard.culture;
      var cAll = computeWith(stAll);

      var ch = '<div class="compare-grid">';
      ch += cmpCard(T.cmpNow, c.total, T.cmpNowTag, [
        [T.cmpRowsCard, esc(fmtShort(c.cardSave))],
        [T.cmpRowsCredits, esc(fmtShort(c.creditsTotal))],
        [T.cmpRowsTotal, '<span class="profit-txt">' + esc(fmtShort(c.total)) + '</span>']
      ], true);
      ch += cmpCard(T.cmpCard, cCard.total, T.cmpCardTag, [
        [T.cmpRowsCard, esc(fmtShort(cCard.cardSave))],
        [T.cmpRowsCredits, esc(fmtShort(cCard.creditsTotal))],
        [T.cmpRowsDiff, '<span class="' + (cCard.total >= c.total ? 'profit-txt' : 'loss-txt') + '">' + (cCard.total >= c.total ? '+' : '') + esc(fmtShort(cCard.total - c.total)) + '</span>']
      ], false);
      ch += cmpCard(T.cmpPension, cPen.total, T.cmpPensionTag, [
        [T.cmpRowsCard, esc(fmtShort(cPen.cardSave))],
        [T.cmpRowsCredits, esc(fmtShort(cPen.creditsTotal))],
        [T.cmpRowsDiff, '<span class="' + (cPen.total >= c.total ? 'profit-txt' : 'loss-txt') + '">' + (cPen.total >= c.total ? '+' : '') + esc(fmtShort(cPen.total - c.total)) + '</span>']
      ], false);
      ch += cmpCard(T.cmpAll, cAll.total, T.cmpAllTag, [
        [T.cmpRowsCard, esc(fmtShort(cAll.cardSave))],
        [T.cmpRowsCredits, esc(fmtShort(cAll.creditsTotal))],
        [T.cmpRowsDiff, '<span class="' + (cAll.total >= c.total ? 'profit-txt' : 'loss-txt') + '">' + (cAll.total >= c.total ? '+' : '') + esc(fmtShort(cAll.total - c.total)) + '</span>']
      ], false);
      ch += '</div>';
      var bestGain = Math.max(0, cCard.total - c.total);
      var penGain = Math.max(0, cAll.total - cCard.total);
      ch += '<p class="compare-note">' + esc(T.cmpNote({ totalTxt: fmtExact(c.total), bestGainTxt: fmtExact(bestGain), pensionGainTxt: fmtExact(penGain) })) + '</p>';
      wrap.innerHTML = ch;
    }

    /* card chart */
    var chartWrap = document.getElementById('card-chart-body');
    if (chartWrap) chartWrap.innerHTML = cardChartSVG(c);

    /* table by salary level */
    var tWrap = document.getElementById('tax-table-wrap');
    if (tWrap) {
      var levels = [30000000, 40000000, 50000000, 55000000, 60000000, 70000000, 80000000, 100000000];
      var curS = c.salary;
      var found = false;
      for (var li = 0; li < levels.length; li++) if (levels[li] === curS) found = true;
      var rowsS = levels.slice();
      if (!found && curS > 0) rowsS.push(curS);
      rowsS.sort(function (a, b) { return a - b; });
      var th = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>';
      th += '<th>' + esc(T.tblHead) + '</th><th>' + esc(T.tblHeadRate) + '</th><th>' + esc(T.tblHeadThresh) + '</th><th>' + esc(T.tblHeadLimit) + '</th><th>' + esc(T.tblHeadTotal) + '</th></tr></thead><tbody>';
      rowsS.forEach(function (sv) {
        var cc = computeWith(state, sv);
        var isCur = Math.abs(sv - curS) < 1;
        var rateTxt = fmtNum(cc.pensionPct, 1) + '% / ' + (cc.rentEligible ? fmtNum(cc.rentPct, 1) + '%' : '—');
        th += '<tr' + (isCur ? ' class="is-current"' : '') + '><th>' + esc(fmtShort(sv)) + (isCur ? '<span class="cell-badge">' + esc(T.tblNow) + '</span>' : '') + '</th>';
        th += '<td>' + esc(rateTxt) + '</td>';
        th += '<td title="' + esc(fmtExact(cc.card.M)) + '">' + esc(fmtShort(cc.card.M)) + '</td>';
        th += '<td title="' + esc(fmtExact(cc.card.baseLimit)) + '">' + esc(fmtShort(cc.card.baseLimit)) + '</td>';
        th += '<td title="' + esc(fmtExact(cc.total)) + '"><strong>' + esc(fmtShort(cc.total)) + '</strong></td>';
        th += '</tr>';
      });
      th += '</tbody></table></div>';
      th += '<p class="field-help">' + esc(T.tblNote) + '</p>';
      tWrap.innerHTML = th;
    }
  }

  /* ---------- state sync / storage / share ---------- */
  var NUM_IDS = { 'in-salary': 'salary', 'in-credit': 'credit', 'in-debit': 'debit', 'in-market': 'market', 'in-culture': 'culture', 'in-pension': 'pension', 'in-irp': 'irp', 'in-rent': 'rent', 'in-medical': 'medical', 'in-education': 'education', 'in-donation': 'donation', 'in-childcredit': 'childCredit' };

  function save() {
    try {
      var o = {};
      for (var k in state) o[k] = state[k];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
    } catch (e) {}
  }
  function loadStorage() {
    try {
      var rawS = localStorage.getItem(STORAGE_KEY);
      if (!rawS) return;
      var o = JSON.parse(rawS);
      if (!o || typeof o !== 'object') return;
      for (var k in DEFAULTS) if (o[k] !== undefined && o[k] !== null) state[k] = o[k];
      state.cardKids = String(state.cardKids);
      state.childCredit = num(state.childCredit);
      state.marriage = state.marriage === true || state.marriage === 'true';
      save();
    } catch (e) {}
  }

  function syncChips(sel, attr, val) {
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      var v = num(nodes[i].getAttribute(attr));
      if (Math.abs(v - val) < 1) nodes[i].classList.add('is-active');
      else nodes[i].classList.remove('is-active');
    }
  }

  function syncForm() {
    for (var id in NUM_IDS) {
      var el = document.getElementById(id);
      if (el) el.value = state[NUM_IDS[id]];
    }
    var radios = ['cardkids', 'medtype', 'edutype', 'birth'];
    ['cardkids', 'medtype', 'edutype', 'birth'].forEach(function (name) {
      var nodes = document.querySelectorAll('input[name="' + name + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].checked = String(nodes[i].value) === String(state[name]);
    });
    var m = document.getElementById('in-marriage');
    if (m) m.checked = !!state.marriage;
    var yNote = document.getElementById('tax-year-note');
    if (yNote) yNote.textContent = yearCfg().label[MODE];
    var ySel = document.getElementById('in-taxyear');
    if (ySel && TAX_YEARS[state.taxYear]) ySel.value = state.taxYear;
    var badge = document.getElementById('rate-badge');
    if (badge) {
      var lowP = state.salary <= yearCfg().pension.salarySplit;
      badge.textContent = MODE === 'ko' ? ('연금 ' + (lowP ? '16.5%' : '13.2%') + ' · 월세 ' + (lowP ? '17%' : '15%')) :
        (MODE === 'en' ? ('Pension ' + (lowP ? '16.5%' : '13.2%') + ' · rent ' + (lowP ? '17%' : '15%')) : ('年金 ' + (lowP ? '16.5%' : '13.2%') + '・家賃 ' + (lowP ? '17%' : '15%')));
    }
    syncChips('#salary-chips .chip', 'data-v', num(state.salary));
    syncChips('#credit-chips .chip', 'data-v', num(state.credit));
    syncChips('#debit-chips .chip', 'data-v', num(state.debit));
    syncChips('#market-chips .chip', 'data-v', num(state.market));
    syncChips('#culture-chips .chip', 'data-v', num(state.culture));
    syncChips('#pension-chips .chip', 'data-v', num(state.pension));
    syncChips('#irp-chips .chip', 'data-v', num(state.irp));
    syncChips('#rent-chips .chip', 'data-v', num(state.rent));
    syncChips('#medical-chips .chip', 'data-v', num(state.medical));
    syncChips('#education-chips .chip', 'data-v', num(state.education));
    syncChips('#donation-chips .chip', 'data-v', num(state.donation));
    syncChips('#childcredit-chips .chip', 'data-v', num(state.childCredit));
  }

  /* share params */
  function stateToParams() {
    var p = [];
    p.push('y=' + encodeURIComponent(state.taxYear || LATEST_YEAR));
    p.push('s=' + Math.round(num(state.salary)));
    p.push('c=' + Math.round(num(state.credit)));
    p.push('d=' + Math.round(num(state.debit)));
    p.push('mk=' + Math.round(num(state.market)));
    p.push('cu=' + Math.round(num(state.culture)));
    p.push('ck=' + (parseInt(state.cardKids, 10) || 0));
    p.push('p=' + Math.round(num(state.pension)));
    p.push('i=' + Math.round(num(state.irp)));
    p.push('rt=' + Math.round(num(state.rent)));
    p.push('mt=' + (state.medType === 'unlimited' ? 'u' : 'g'));
    p.push('md=' + Math.round(num(state.medical)));
    p.push('et=' + (state.eduType === 'college' ? 'c' : (state.eduType === 'self' ? 's' : 'h')));
    p.push('ed=' + Math.round(num(state.education)));
    p.push('dn=' + Math.round(num(state.donation)));
    p.push('cc=' + Math.round(num(state.childCredit)));
    p.push('b=' + (state.birth || 'none'));
    p.push('m=' + (state.marriage ? '1' : '0'));
    return p.join('&');
  }
  function shareUrl() { return location.origin + location.pathname + '?' + stateToParams(); }
  function readParams() {
    if (!location.search) return false;
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    var touched = false;
    if (q.has('y')) { var yv = String(q.get('y')); if (TAX_YEARS[yv]) { state.taxYear = yv; touched = true; } }
    if (q.has('s')) { state.salary = Math.max(0, num(q.get('s'))); touched = true; }
    if (q.has('c')) { state.credit = Math.max(0, num(q.get('c'))); touched = true; }
    if (q.has('d')) { state.debit = Math.max(0, num(q.get('d'))); touched = true; }
    if (q.has('mk')) { state.market = Math.max(0, num(q.get('mk'))); touched = true; }
    if (q.has('cu')) { state.culture = Math.max(0, num(q.get('cu'))); touched = true; }
    if (q.has('ck')) { state.cardKids = String(clamp(Math.round(num(q.get('ck'))), 0, 2)); touched = true; }
    if (q.has('p')) { state.pension = Math.max(0, num(q.get('p'))); touched = true; }
    if (q.has('i')) { state.irp = Math.max(0, num(q.get('i'))); touched = true; }
    if (q.has('rt')) { state.rent = Math.max(0, num(q.get('rt'))); touched = true; }
    if (q.has('mt')) { state.medType = q.get('mt') === 'u' ? 'unlimited' : 'general'; touched = true; }
    if (q.has('md')) { state.medical = Math.max(0, num(q.get('md'))); touched = true; }
    if (q.has('et')) { var et = q.get('et'); state.eduType = et === 'c' ? 'college' : (et === 's' ? 'self' : 'school'); touched = true; }
    if (q.has('ed')) { state.education = Math.max(0, num(q.get('ed'))); touched = true; }
    if (q.has('dn')) { state.donation = Math.max(0, num(q.get('dn'))); touched = true; }
    if (q.has('cc')) { state.childCredit = clamp(Math.round(num(q.get('cc'))), 0, 10); touched = true; }
    if (q.has('b')) { var b = q.get('b'); if (['none', 'first', 'second', 'third'].indexOf(b) >= 0) { state.birth = b; touched = true; } }
    if (q.has('m')) { state.marriage = q.get('m') === '1'; touched = true; }
    return touched;
  }
  var urlTimer = null;
  function updateUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(function () {
      try { if (window.history && history.replaceState) history.replaceState(null, '', location.pathname + '?' + stateToParams()); } catch (e) {}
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
    var lines = [MODE === 'ko' ? '2027 연말정산(2026년 귀속) 환급 계산' : (MODE === 'en' ? '2027 Korea Year-End Tax Refund Calculator (2026 income)' : '2027年 韓国年末調整 還付シミュレーター（2026年所得）')];
    var pack = {
      salaryExact: fmtExact(c.salary), margTxt: fmtNum(c.marginalPct, 1),
      cardDedExact: fmtExact(c.card.ded), cardSaveExact: fmtExact(c.cardSave),
      deductibleExact: fmtExact(c.deductible), pensionExact: fmtExact(c.pensionCredit),
      rentBaseExact: fmtExact(c.rentBase), rentExact: fmtExact(c.rentCredit),
      medBaseExact: fmtExact(c.medBase), medExact: fmtExact(c.medCredit),
      eduBaseExact: fmtExact(c.eduBase), eduExact: fmtExact(c.eduCredit),
      donExact: fmtExact(c.donCredit), familyExact: fmtExact(c.familyCredit),
      creditsTotalExact: fmtExact(c.creditsTotal), totalExact: fmtExact(c.total)
    };
    lines = lines.concat(T.sumLines(pack));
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
  function toggleTheme() {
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
        if (NUM_IDS[t.id]) {
          state[NUM_IDS[t.id]] = num(t.value);
          syncForm();
          save();
          updateUrl();
          render();
        }
      });
      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        if (t.id === 'in-taxyear') { state.taxYear = TAX_YEARS[t.value] ? t.value : LATEST_YEAR; save(); updateUrl(); render(); }
        else if (t.name === 'cardkids') { state.cardKids = String(t.value); save(); updateUrl(); render(); }
        else if (t.name === 'medtype') { state.medType = t.value; save(); updateUrl(); render(); }
        else if (t.name === 'edutype') { state.eduType = t.value; save(); updateUrl(); render(); }
        else if (t.name === 'birth') { state.birth = t.value; save(); updateUrl(); render(); }
        else if (t.id === 'in-marriage') { state.marriage = !!t.checked; save(); updateUrl(); render(); }
      });
    }
    function chipGroup(id, key) {
      var wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.chip') : null;
        if (!btn) return;
        state[key] = num(btn.getAttribute('data-v'));
        syncForm();
        save();
        updateUrl();
        render();
      });
    }
    chipGroup('salary-chips', 'salary');
    chipGroup('credit-chips', 'credit');
    chipGroup('debit-chips', 'debit');
    chipGroup('market-chips', 'market');
    chipGroup('culture-chips', 'culture');
    chipGroup('pension-chips', 'pension');
    chipGroup('irp-chips', 'irp');
    chipGroup('rent-chips', 'rent');
    chipGroup('medical-chips', 'medical');
    chipGroup('education-chips', 'education');
    chipGroup('donation-chips', 'donation');
    chipGroup('childcredit-chips', 'childCredit');

    var bReset = document.getElementById('btn-reset');
    if (bReset) bReset.addEventListener('click', resetAll);
    var bCopy = document.getElementById('btn-copy');
    if (bCopy) bCopy.addEventListener('click', function () { copyText(buildSummaryText(), T.copied); });
    var bLink = document.getElementById('btn-link');
    if (bLink) bLink.addEventListener('click', function () { copyText(shareUrl(), T.linkCopied); });
    var bTheme = document.getElementById('btn-theme');
    if (bTheme) bTheme.addEventListener('click', toggleTheme);
  }

  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    var ySel = document.getElementById('in-taxyear');
    if (ySel) {
      ySel.innerHTML = '';
      YEAR_KEYS.forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = TAX_YEARS[k].label[MODE]; ySel.appendChild(o); });
      ySel.hidden = YEAR_KEYS.length <= 1;   /* shown automatically once a second tax year is added */
    }
    loadStorage();
    if (!TAX_YEARS[state.taxYear]) state.taxYear = LATEST_YEAR;
    readParams();
    syncForm();
    bind();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* read-only hook for tests / other pages (no effect on the calculator) */
  window.__yearEndTax = {
    TAX_YEARS: TAX_YEARS, YEAR_KEYS: YEAR_KEYS,
    compute: compute, computeWith: computeWith, cardCompute: cardCompute, cardGolden: cardGolden,
    state: function () { return state; }
  };
})();
