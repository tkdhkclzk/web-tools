/* CBM · Container Load & Landed Cost Calculator — shared logic (KO / EN / JA)
   Pure vanilla JS, no build step. All calculations run in the browser.

   - Cartons (up to 15 rows): L × W × H (cm or in) × cartons → CBM m³, gross weight (kg or lb)
   - Container fill: 20ft 33.2 m³ · 40ft 67.7 m³ · 40ft HC 76.4 m³ (nominal capacities)
   - Air chargeable weight: volumetric = total CBM × 1,000,000 ÷ 6,000; chargeable = max(actual kg, volumetric kg)
   - LCL freight ton (W/M): max(total CBM, total tonnes)
   - Landed cost: goods (USD) + freight → insurance (goods + freight) × 110% × rate% = CIF
       → duty = duty base (CIF or goods) × rate% → VAT/GST = (CIF + duty) × rate%
       → destination fees (terminal, brokerage, trucking, bank, in local currency)
     Landed cost = goods + freight + insurance + duty + destination fees (+ VAT when not recoverable)
     Cash out    = landed + recoverable VAT
   - Unit economics: landed cost per unit, selling price → gross margin %, markup %,
     break-even price, price needed for a target margin % */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var raw = (htmlEl.lang || 'ko').toLowerCase();
  var MODE = raw.indexOf('ja') === 0 ? 'ja' : (raw.indexOf('en') === 0 ? 'en' : 'ko');
  var CUR = MODE === 'ko' ? 'KRW' : (MODE === 'en' ? 'USD' : 'JPY');
  var STORAGE_KEY = 'cbm-landed-cost:v1:' + MODE;

  /* ---------- constants ---------- */

  var CONTAINERS = [
    { key: 'c20', label: '20ft', cbm: 33.2 },
    { key: 'c40', label: '40ft', cbm: 67.7 },
    { key: 'c40hc', label: '40ft HC', cbm: 76.4 }
  ];
  var AIR_DIVISOR = 6000;
  var INS_FACTOR = 1.1;
  var MAX_ROWS = 15;
  var DUTY_RATES = [0, 5, 8, 10, 13, 20];
  var CM_PER_IN = 2.54;
  var KG_PER_LB = 0.45359237;

  var DEFAULTS = {
    ko: {
      unitSys: 'metric',
      rows: [
        { name: '보온 텀블러 500ml', l: 52, w: 38, h: 30, qty: 120, kg: 12, units: 24 },
        { name: '보온 텀블러 750ml', l: 52, w: 38, h: 34, qty: 80, kg: 14, units: 18 }
      ],
      fx: 1350, goods: 41040, freightMode: 'lcl', freightRate: 95, container: 'c20',
      insRate: 0.3, dutyBase: 'cif', dutyRate: 8, vatRate: 10, vatRecover: true,
      term: 200000, broker: 150000, truck: 300000, bank: 80000, price: 22000, target: 30
    },
    en: {
      unitSys: 'metric',
      rows: [
        { name: 'Insulated tumbler 500 ml', l: 52, w: 38, h: 30, qty: 120, kg: 12, units: 24 },
        { name: 'Insulated tumbler 750 ml', l: 52, w: 38, h: 34, qty: 80, kg: 14, units: 18 }
      ],
      fx: 1, goods: 41040, freightMode: 'lcl', freightRate: 95, container: 'c20',
      insRate: 0.3, dutyBase: 'goods', dutyRate: 8, vatRate: 0, vatRecover: true,
      term: 200, broker: 150, truck: 300, bank: 80, price: 17.5, target: 30
    },
    ja: {
      unitSys: 'metric',
      rows: [
        { name: '保温タンブラー 500ml', l: 52, w: 38, h: 30, qty: 120, kg: 12, units: 24 },
        { name: '保温タンブラー 750ml', l: 52, w: 38, h: 34, qty: 80, kg: 14, units: 18 }
      ],
      fx: 155, goods: 41040, freightMode: 'lcl', freightRate: 95, container: 'c20',
      insRate: 0.3, dutyBase: 'cif', dutyRate: 8, vatRate: 10, vatRecover: true,
      term: 20000, broker: 15000, truck: 30000, bank: 8000, price: 2600, target: 30
    }
  };

  var state = {};

  function cloneRows(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      out.push({ name: rows[i].name, l: rows[i].l, w: rows[i].w, h: rows[i].h, qty: rows[i].qty, kg: rows[i].kg, units: rows[i].units });
    }
    return out;
  }

  function loadDefaults() {
    var d = DEFAULTS[MODE];
    state = {
      unitSys: d.unitSys, rows: cloneRows(d.rows),
      fx: d.fx, goods: d.goods, freightMode: d.freightMode, freightRate: d.freightRate, container: d.container,
      insRate: d.insRate, dutyBase: d.dutyBase, dutyRate: d.dutyRate, vatRate: d.vatRate, vatRecover: d.vatRecover,
      term: d.term, broker: d.broker, truck: d.truck, bank: d.bank, price: d.price, target: d.target
    };
  }
  loadDefaults();

  /* ---------- text ---------- */

  var T = {
    ko: {
      copied: '결과를 복사했습니다.', linkCopied: '공유 링크를 복사했습니다.', copyFail: '복사에 실패했습니다.',
      resetDone: '기본 예시로 초기화했습니다.', shareTail: '공유 링크',
      sumTitle: 'CBM·컨테이너 적재 & 수입 착지도 원가 계산기',
      namePh: '품명(선택)', removeRow: '행 삭제', addRow: '+ 카톤 추가', maxRows: '최대 15행까지 입력할 수 있습니다.',
      lLbl: '가로', wLbl: '세로', hLbl: '높이', qtyLbl: '카톤 수', kgLbl: '카톤당 중량', unitsLbl: '카톤당 수량',
      unitCm: 'cm', unitIn: 'in', unitKg: 'kg', unitLb: 'lb', unitEa: '개',
      cbmPer: '카톤당', rowCbm: '행 CBM', rowKg: '행 중량',
      freightRateLabel: {
        amount: '운임 총액 (USD)', fcl: '컨테이너 1대당 운임 (USD)',
        lcl: 'LCL 단가 (USD / W/M)', air: '항공 단가 (USD / kg)'
      },
      freightHelp: {
        amount: function (c) { return '견적서에 적힌 총 운임을 그대로 입력합니다. 현재 운임 ' + usd(c.freightUSD) + '.'; },
        fcl: function (c) { return c.contLabel + ' ' + fmtM3(c.contCap, 0) + ' 기준 → ' + fmtNum(Math.round(c.fclCount), 0) + '대 필요 × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (부피 기준 · 컨테이너 중량 제한은 별도 확인)'; },
        lcl: function (c) { return 'W/M ' + fmtNum(c.wm, 2) + ' × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (W/M = 부피와 중량 톤 중 큰 값 · 실제 청구는 최소 1 W/M과 올림 단위가 적용될 수 있음)'; },
        air: function (c) { return '항공 청구중량 ' + fmtNum(Math.round(c.chargeableKg), 0) + ' kg × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (부피중량 ÷6,000 기준 · 항공사에 따라 ÷5,000)'; }
      },
      sum: {
        title: '총 착지도 원가', badgeCbm: '총', badgeUnits: '총', ea: '개', badgeFill: '20ft 적재율',
        unitCost: '단위당 착지도 원가', cash: '총 지출 (현금, 부가세 포함)',
        cif: 'CIF 가격 (물품 + 운임 + 보험)', duty: '수입 관세', vat: '부가세 (VAT)',
        dest: '목적지 비용 (터미널·통관·내륙·은행)', price: '단위당 판매가',
        target: function (t) { return t + '% 마진 목표 판매가'; },
        unitCostSub: function (c) { return '물품 원가 ' + fmtUnit(c.goodsPerUnit) + ' + 수입 부대비용 ' + fmtUnit(Math.max(0, c.perUnit - c.goodsPerUnit)); },
        cashSub: function (c) { return '회수 가능 부가세 ' + fmtCompact(c.recoverableVat) + ' · 단위당 ' + fmtUnit(c.perUnitCash); },
        cifSub: function (c) { return '물품 ' + fmtCompact(c.goodsL) + ' + 운임 ' + fmtCompact(c.freightL) + ' + 보험 ' + fmtCompact(c.insL); },
        dutySub: function (c) { return (c.dutyBase === 'goods' ? '물품가' : 'CIF') + ' 기준 · ' + usd(c.dutyUSD); },
        vatSub: function (c) { return '(CIF + 관세) × ' + fmtNum(c.vatRate, 1) + '% · ' + (c.vatRecover ? '환급 가능 → 원가 제외' : '환급 불가 → 원가에 포함'); },
        destSub: '터미널·CFS + 통관 대행 + 내륙 운송 + 은행·서류',
        priceSub: function (c) { return '마진 ' + fmtNum(c.marginPct, 1) + '% · 마크업 ' + fmtNum(c.markupPct, 1) + '% · 총이익 ' + fmtCompact(c.grossProfit); },
        targetSub: function (c) { return '원가 ' + fmtUnit(c.perUnit) + ' ÷ (1 − ' + fmtNum(c.target, 0) + '%)'; },
        gaugeTitle: '착지도 원가 구조 (부가세 제외)',
        gGoods: '물품가', gFreight: '운임·보험', gDuty: '관세', gDest: '목적지 비용',
        warnBelow: function (c) { return '판매가 ' + fmtUnit(c.price) + '이 단위당 착지도 원가 ' + fmtUnit(c.perUnit) + '보다 낮습니다. 지금 팔면 단위당 <b>' + fmtUnit(c.perUnit - c.price) + '</b>씩 손해입니다.'; },
        warnVat: function (c) { return '부가세 ' + fmtCompact(c.vatL) + '은 매입세액으로 환급된다고 보고 착지도 원가에서 뺐습니다. 환급이 어렵다면 "부가세 환급 가능" 체크를 해제하세요.'; },
        warnAir: function (c) { return '항공 부피중량 ' + fmtNum(Math.round(c.volKg), 0) + ' kg이 실중량 ' + fmtNum(Math.round(c.totalKg), 0) + ' kg보다 커서, 청구중량을 부피중량 기준으로 계산했습니다.'; },
        infoEmpty: '카톤 크기와 수량을 넣으면 총 CBM·컨테이너 적재율·착지도 원가가 바로 계산됩니다.',
        okMargin: function (c) { return '목표 마진 ' + fmtNum(c.target, 0) + '%를 맞추려면 단위당 ' + fmtUnit(c.targetPrice) + ' 이상에 팔아야 합니다 (현재 판매가 ' + fmtUnit(c.price) + ').'; }
      },
      cmp: {
        heading: '컨테이너 3종 · LCL · 항공 적재 비교',
        fill: '적재율', need: function (n) { return n + '대 필요'; }, spare: '남는 용적', cap: '적재 용적', cargo: '현재 화물', wt: '화물 중량',
        lclTitle: 'LCL (W/M)', wm: 'W/M', volume: '부피', tonnes: '중량 톤', basis: '운임 기준 = max(부피, 톤)',
        airTitle: '항공 (청구중량)', chargeable: '항공 청구중량', actual: '실중량', volWt: '부피중량 (÷6,000)', basisAir: '둘 중 큰 값이 청구중량',
        empty: '값을 입력하면 적재율이 표시됩니다.',
        needMore: function (c) { return c.totalCbm > 0 ? '' : ''; }
      },
      lad: {
        heading: 'EXW·FOB → CIF → DDP 단계별 원가',
        colItem: '단계 · 항목', colUsd: '결제 통화 (USD)', colLocal: 'KRW', colShare: '비중',
        goods: '① 물품가 (EXW / FOB)', freight: '② 국제 운임', ins: '③ 보험료 (물품+운임의 110% × 요율)',
        cif: '= CIF 가격 (목적항 도착)', duty: '④ 수입 관세', vat: '⑤ 부가세 (환급 시 원가 제외)',
        dest: '⑥ 목적지 비용 (터미널·통관·내륙·은행)', landed: '= 총 착지도 원가 (부가세 제외)', cash: '= 총 지출 (현금, 부가세 포함)',
        recover: '환급', note: '비중은 총 착지도 원가(부가세 제외) 기준입니다.'
      },
      duty: {
        heading: '관세율별 착지도 원가 · 단위당 원가',
        colRate: '관세율', colDuty: '관세', colVat: '부가세', colLanded: '총 착지도 원가', colUnit: '단위당',
        cur: '현재', note: '관세율만 바꿔 가며 다른 입력값은 그대로 두었습니다. 부가세는 (CIF + 관세) 기준입니다.'
      },
      sumLine: {
        cargo: '화물', cont: '컨테이너 적재율', air: '항공 청구중량', wm: 'LCL W/M', cif: 'CIF',
        duty: '관세', vat: '부가세', dest: '목적지 비용', landed: '총 착지도 원가 (부가세 제외)', cash: '총 지출 (현금)',
        perUnit: '단위당 착지도 원가', perUnitCash: '단위당 현금 지출', price: '판매가', margin: '마진',
        markup: '마크업', target: '마진 목표가', volKg: '부피중량', recover: '회수 가능 부가세', goodsPerUnit: '단위당 물품 원가', cartons: '카톤'
      }
    },
    en: {
      copied: 'Result copied.', linkCopied: 'Share link copied.', copyFail: 'Copy failed.',
      resetDone: 'Reset to the example values.', shareTail: 'Share link',
      sumTitle: 'CBM, Container Load & Landed Cost Calculator',
      namePh: 'Product (optional)', removeRow: 'Remove row', addRow: '+ Add carton row', maxRows: 'Up to 15 rows.',
      lLbl: 'Length', wLbl: 'Width', hLbl: 'Height', qtyLbl: 'Cartons', kgLbl: 'Weight / carton', unitsLbl: 'Units / carton',
      unitCm: 'cm', unitIn: 'in', unitKg: 'kg', unitLb: 'lb', unitEa: 'pcs',
      cbmPer: 'Per carton', rowCbm: 'Row CBM', rowKg: 'Row weight',
      freightRateLabel: {
        amount: 'Total freight (USD)', fcl: 'Freight per container (USD)',
        lcl: 'LCL rate (USD / W/M)', air: 'Air rate (USD / kg)'
      },
      freightHelp: {
        amount: function (c) { return 'Type the total freight from your quote. Current freight: ' + usd(c.freightUSD) + '.'; },
        fcl: function (c) { return c.contLabel + ' at ' + fmtM3(c.contCap, 0) + ' → ' + fmtNum(Math.round(c.fclCount), 0) + ' container(s) × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (by volume — check the container weight limit separately)'; },
        lcl: function (c) { return 'W/M ' + fmtNum(c.wm, 2) + ' × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (W/M = the larger of CBM and tonnes; carriers often bill a 1 W/M minimum and round up)'; },
        air: function (c) { return 'Air chargeable weight ' + fmtNum(Math.round(c.chargeableKg), 0) + ' kg × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + ' (volumetric ÷6,000; some carriers use ÷5,000)'; }
      },
      sum: {
        title: 'Total landed cost', badgeCbm: 'Total', badgeUnits: 'Total', ea: 'pcs', badgeFill: '20ft fill',
        unitCost: 'Landed cost per unit', cash: 'Total cash out (VAT/GST included)',
        cif: 'CIF value (goods + freight + insurance)', duty: 'Import duty', vat: 'VAT / GST',
        dest: 'Destination charges (terminal, broker, trucking, bank)', price: 'Selling price per unit',
        target: function (t) { return 'Price for ' + t + '% margin'; },
        unitCostSub: function (c) { return 'Goods ' + fmtUnit(c.goodsPerUnit) + ' + import cost ' + fmtUnit(Math.max(0, c.perUnit - c.goodsPerUnit)); },
        cashSub: function (c) { return 'Recoverable VAT/GST ' + fmtCompact(c.recoverableVat) + ' · per unit ' + fmtUnit(c.perUnitCash); },
        cifSub: function (c) { return 'Goods ' + fmtCompact(c.goodsL) + ' + freight ' + fmtCompact(c.freightL) + ' + insurance ' + fmtCompact(c.insL); },
        dutySub: function (c) { return 'on ' + (c.dutyBase === 'goods' ? 'goods value' : 'CIF') + ' · ' + usd(c.dutyUSD); },
        vatSub: function (c) { return '(CIF + duty) × ' + fmtNum(c.vatRate, 1) + '% · ' + (c.vatRecover ? 'recoverable → excluded from cost' : 'not recoverable → added to cost'); },
        destSub: 'Terminal/CFS + customs broker + inland trucking + bank & docs',
        priceSub: function (c) { return 'Margin ' + fmtNum(c.marginPct, 1) + '% · markup ' + fmtNum(c.markupPct, 1) + '% · gross profit ' + fmtCompact(c.grossProfit); },
        targetSub: function (c) { return 'Cost ' + fmtUnit(c.perUnit) + ' ÷ (1 − ' + fmtNum(c.target, 0) + '%)'; },
        gaugeTitle: 'Where the landed cost goes (VAT excluded)',
        gGoods: 'Goods', gFreight: 'Freight & insurance', gDuty: 'Duty', gDest: 'Destination charges',
        warnBelow: function (c) { return 'Your price of ' + fmtUnit(c.price) + ' is below the landed cost of ' + fmtUnit(c.perUnit) + ' per unit. At this price you lose <b>' + fmtUnit(c.perUnit - c.price) + '</b> on every unit.'; },
        warnVat: function (c) { return 'VAT/GST of ' + fmtCompact(c.vatL) + ' is treated as recoverable input tax and left out of the landed cost. If you cannot reclaim it, untick "VAT/GST recoverable".'; },
        warnAir: function (c) { return 'The air volumetric weight (' + fmtNum(Math.round(c.volKg), 0) + ' kg) is above the actual weight (' + fmtNum(Math.round(c.totalKg), 0) + ' kg), so the chargeable weight uses the volumetric figure.'; },
        infoEmpty: 'Enter carton sizes and quantities to see total CBM, container fill and the landed cost.',
        okMargin: function (c) { return 'To hit a ' + fmtNum(c.target, 0) + '% margin, charge at least ' + fmtUnit(c.targetPrice) + ' per unit (your price: ' + fmtUnit(c.price) + ').'; }
      },
      cmp: {
        heading: 'Container types, LCL and air compared',
        fill: 'Fill', need: function (n) { return n + ' container(s)'; }, spare: 'Spare space', cap: 'Capacity', cargo: 'Current cargo', wt: 'Cargo weight',
        lclTitle: 'LCL (W/M)', wm: 'W/M', volume: 'Volume', tonnes: 'Weight (t)', basis: 'Freight basis = max(CBM, tonnes)',
        airTitle: 'Air (chargeable)', chargeable: 'Air chargeable weight', actual: 'Actual weight', volWt: 'Volumetric (÷6,000)', basisAir: 'The larger of the two is charged',
        empty: 'Enter values to see the fill rate.',
        needMore: function () { return ''; }
      },
      lad: {
        heading: 'EXW / FOB → CIF → DDP step by step',
        colItem: 'Step · item', colUsd: 'USD', colLocal: 'USD (your currency)', colShare: 'Share',
        goods: '① Goods value (EXW / FOB)', freight: '② International freight', ins: '③ Insurance (110% of goods + freight × rate)',
        cif: '= CIF value (at destination port)', duty: '④ Import duty', vat: '⑤ VAT / GST (left out of cost if recoverable)',
        dest: '⑥ Destination charges (terminal, broker, trucking, bank)', landed: '= Total landed cost (excl. recoverable VAT)', cash: '= Total cash out (VAT included)',
        recover: 'recoverable', note: 'Shares are based on the total landed cost (VAT excluded).'
      },
      duty: {
        heading: 'Landed cost by duty rate',
        colRate: 'Duty rate', colDuty: 'Duty', colVat: 'VAT/GST', colLanded: 'Total landed cost', colUnit: 'Per unit',
        cur: 'current', note: 'Only the duty rate changes; everything else stays the same. VAT/GST is charged on (CIF + duty).'
      },
      sumLine: {
        cargo: 'Cargo', cont: 'Container fill', air: 'Air chargeable weight', wm: 'LCL W/M', cif: 'CIF',
        duty: 'Duty', vat: 'VAT/GST', dest: 'Destination charges', landed: 'Total landed cost (excl. recoverable VAT)', cash: 'Total cash out',
        perUnit: 'Landed cost per unit', perUnitCash: 'Cash per unit', price: 'Selling price', margin: 'Margin',
        markup: 'Markup', target: 'Target-margin price', volKg: 'Volumetric weight', recover: 'Recoverable VAT/GST', goodsPerUnit: 'Goods per unit', cartons: 'Cartons'
      }
    },
    ja: {
      copied: '結果をコピーしました。', linkCopied: '共有リンクをコピーしました。', copyFail: 'コピーに失敗しました。',
      resetDone: '例の値にリセットしました。', shareTail: '共有リンク',
      sumTitle: 'CBM・コンテナ積載＆輸入着地原価計算機',
      namePh: '品名(任意)', removeRow: '行を削除', addRow: '+ カートン追加', maxRows: '最大15行まで入力できます。',
      lLbl: '縦', wLbl: '横', hLbl: '高さ', qtyLbl: 'カートン数', kgLbl: 'カートン当たり重量', unitsLbl: 'カートン当たり数量',
      unitCm: 'cm', unitIn: 'in', unitKg: 'kg', unitLb: 'lb', unitEa: '個',
      cbmPer: '1カートン', rowCbm: '行 CBM', rowKg: '行重量',
      freightRateLabel: {
        amount: '運賃総額 (USD)', fcl: 'コンテナ1本当たり運賃 (USD)',
        lcl: 'LCL単価 (USD / W/M)', air: '航空単価 (USD / kg)'
      },
      freightHelp: {
        amount: function (c) { return '見積書の運賃総額をそのまま入力します。現在の運賃 ' + usd(c.freightUSD) + '。'; },
        fcl: function (c) { return c.contLabel + ' ' + fmtM3(c.contCap, 0) + ' 基準 → ' + fmtNum(Math.round(c.fclCount), 0) + '本必要 × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + '（容積基準・コンテナの重量制限は別途確認）'; },
        lcl: function (c) { return 'W/M ' + fmtNum(c.wm, 2) + ' × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + '（W/M は容積と重量トンの大きい方・実際は最低1 W/Mや切り上げ単位が適用される場合あり）'; },
        air: function (c) { return '航空請求重量 ' + fmtNum(Math.round(c.chargeableKg), 0) + ' kg × ' + usd(c.freightRate) + ' = ' + usd(c.freightUSD) + '（容積重量 ÷6,000 基準・航空会社により ÷5,000）'; }
      },
      sum: {
        title: '総着地原価', badgeCbm: '合計', badgeUnits: '合計', ea: '個', badgeFill: '20ft 積載率',
        unitCost: '1個当たり着地原価', cash: '総支出（現金・消費税込み）',
        cif: 'CIF価格（商品＋運賃＋保険）', duty: '輸入関税', vat: '消費税',
        dest: '仕向地費用（ターミナル・通関・国内輸送・銀行）', price: '1個当たり販売価格',
        target: function (t) { return '粗利率 ' + t + '% の販売価格'; },
        unitCostSub: function (c) { return '商品原価 ' + fmtUnit(c.goodsPerUnit) + ' ＋ 輸入付帯費 ' + fmtUnit(Math.max(0, c.perUnit - c.goodsPerUnit)); },
        cashSub: function (c) { return '還付可能な消費税 ' + fmtCompact(c.recoverableVat) + ' · 1個当たり ' + fmtUnit(c.perUnitCash); },
        cifSub: function (c) { return '商品 ' + fmtCompact(c.goodsL) + ' ＋ 運賃 ' + fmtCompact(c.freightL) + ' ＋ 保険 ' + fmtCompact(c.insL); },
        dutySub: function (c) { return (c.dutyBase === 'goods' ? '商品価格' : 'CIF') + ' 基準 · ' + usd(c.dutyUSD); },
        vatSub: function (c) { return '(CIF + 関税) × ' + fmtNum(c.vatRate, 1) + '% · ' + (c.vatRecover ? '仕入税額控除可 → 原価から除外' : '控除不可 → 原価に加算'); },
        destSub: 'ターミナル/CFS ＋ 通関代行 ＋ 国内輸送 ＋ 銀行・書類',
        priceSub: function (c) { return '粗利率 ' + fmtNum(c.marginPct, 1) + '% · 値入率 ' + fmtNum(c.markupPct, 1) + '% · 粗利益 ' + fmtCompact(c.grossProfit); },
        targetSub: function (c) { return '原価 ' + fmtUnit(c.perUnit) + ' ÷ (1 − ' + fmtNum(c.target, 0) + '%)'; },
        gaugeTitle: '着地原価の内訳（消費税を除く）',
        gGoods: '商品代', gFreight: '運賃・保険', gDuty: '関税', gDest: '仕向地費用',
        warnBelow: function (c) { return '販売価格 ' + fmtUnit(c.price) + ' は1個当たり着地原価 ' + fmtUnit(c.perUnit) + ' を下回っています。今売ると1個ごとに <b>' + fmtUnit(c.perUnit - c.price) + '</b> の赤字です。'; },
        warnVat: function (c) { return '消費税 ' + fmtCompact(c.vatL) + ' は仕入税額控除で還付される前提で着地原価から除外しました。控除できない場合は「消費税を仕入税額控除できる」のチェックを外してください。'; },
        warnAir: function (c) { return '航空の容積重量 ' + fmtNum(Math.round(c.volKg), 0) + ' kg が実重量 ' + fmtNum(Math.round(c.totalKg), 0) + ' kg を上回るため、請求重量は容積重量で計算しました。'; },
        infoEmpty: 'カートンのサイズと数量を入れると、CBM・コンテナ積載率・着地原価がすぐに計算されます。',
        okMargin: function (c) { return '粗利率 ' + fmtNum(c.target, 0) + '% を確保するには1個 ' + fmtUnit(c.targetPrice) + ' 以上で売る必要があります（現在の販売価格 ' + fmtUnit(c.price) + '）。'; }
      },
      cmp: {
        heading: 'コンテナ3種・LCL・航空の積載比較',
        fill: '積載率', need: function (n) { return n + '本必要'; }, spare: '余裕容積', cap: '積載容積', cargo: '現在の貨物', wt: '貨物重量',
        lclTitle: 'LCL (W/M)', wm: 'W/M', volume: '容積', tonnes: '重量トン', basis: '運賃基準 = max(容積, トン)',
        airTitle: '航空（請求重量）', chargeable: '航空請求重量', actual: '実重量', volWt: '容積重量 (÷6,000)', basisAir: '大きい方が請求重量',
        empty: '値を入力すると積載率が表示されます。',
        needMore: function () { return ''; }
      },
      lad: {
        heading: 'EXW・FOB → CIF → DDP の段階別コスト',
        colItem: '段階・項目', colUsd: '決済通貨 (USD)', colLocal: '円', colShare: '構成比',
        goods: '① 商品価格 (EXW / FOB)', freight: '② 国際運賃', ins: '③ 保険料（(商品＋運賃) × 110% × 料率）',
        cif: '= CIF価格（仕向港到着）', duty: '④ 輸入関税', vat: '⑤ 消費税（仕入税額控除なら原価から除外）',
        dest: '⑥ 仕向地費用（ターミナル・通関・国内輸送・銀行）', landed: '= 総着地原価（消費税を除く）', cash: '= 総支出（現金・消費税込み）',
        recover: '還付', note: '構成比は総着地原価（消費税を除く）を100%とした割合です。'
      },
      duty: {
        heading: '関税率別の着地原価・1個当たり原価',
        colRate: '関税率', colDuty: '関税', colVat: '消費税', colLanded: '総着地原価', colUnit: '1個当たり',
        cur: '現在', note: '関税率だけを変え、ほかの入力はそのままです。消費税は (CIF + 関税) 基準です。'
      },
      sumLine: {
        cargo: '貨物', cont: 'コンテナ積載率', air: '航空請求重量', wm: 'LCL W/M', cif: 'CIF',
        duty: '関税', vat: '消費税', dest: '仕向地費用', landed: '総着地原価（消費税を除く）', cash: '総支出（現金）',
        perUnit: '1個当たり着地原価', perUnitCash: '1個当たり現金支出', price: '販売価格', margin: '粗利率',
        markup: '値入率', target: '粗利率目標の価格', volKg: '容積重量', recover: '還付可能な消費税', goodsPerUnit: '1個当たり商品代', cartons: 'カートン'
      }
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

  function fmtUSD(v) {
    var a = Math.round(v * 100) / 100;
    return (a < 0 ? '-$' : '$') + fmtNum(Math.abs(a), 2);
  }
  function usd(v) { return fmtUSD(v); }

  function fmtExact(v) {
    if (CUR === 'KRW') return fmtNum(Math.round(v), 0) + '원';
    if (CUR === 'JPY') return fmtNum(Math.round(v), 0) + '円';
    return (v < 0 ? '-$' : '$') + fmtNum(Math.abs(Math.round(v * 100) / 100), 2);
  }

  function fmtCompact(v) {
    var a = Math.round(Math.abs(v));
    var sign = v < 0 ? '-' : '';
    if (CUR === 'USD') {
      if (a >= 1000000) return sign + '$' + fmtNum(a / 1000000, 2) + 'M';
      if (a >= 10000) return sign + '$' + fmtNum(a / 1000, 1) + 'K';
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
    if (a >= 10000) return sign + fmtNum(a / 10000, a >= 10000000 ? 0 : 1) + '万円';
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

  function fmtUnit(v) {
    if (CUR === 'KRW') return fmtNum(Math.round(v), 0) + '원';
    if (CUR === 'JPY') return fmtNum(Math.round(v), 0) + '円';
    return (v < 0 ? '-$' : '$') + fmtNum(Math.abs(Math.round(v * 100) / 100), 2);
  }

  function fmtM3(v, dec) {
    return fmtNum(v, dec == null ? 2 : dec) + ' m³';
  }
  function fmtPct(v) {
    if (!isFinite(v)) return '—';
    return fmtNum(v, 1) + '%';
  }

  /* ---------- calculation ---------- */

  function containerBy(key) {
    for (var i = 0; i < CONTAINERS.length; i++) {
      if (CONTAINERS[i].key === key) return CONTAINERS[i];
    }
    return CONTAINERS[0];
  }

  function compute(s) {
    var toCm = s.unitSys === 'imperial' ? CM_PER_IN : 1;
    var toKg = s.unitSys === 'imperial' ? KG_PER_LB : 1;

    var rows = [];
    var totalCartons = 0, totalCbm = 0, totalKg = 0, totalUnits = 0;
    for (var i = 0; i < s.rows.length; i++) {
      var r = s.rows[i];
      var l = Math.max(0, num(r.l)) * toCm;
      var w = Math.max(0, num(r.w)) * toCm;
      var h = Math.max(0, num(r.h)) * toCm;
      var qty = Math.max(0, num(r.qty));
      var kg = Math.max(0, num(r.kg)) * toKg;
      var upc = Math.max(0, num(r.units));
      var cbmPer = l * w * h / 1000000;
      var rowCbm = cbmPer * qty;
      var rowKg = kg * qty;
      var rowUnits = upc * qty;
      rows.push({
        name: r.name || '', cbmPer: cbmPer, cbm: rowCbm, kg: rowKg,
        cartons: qty, units: rowUnits, unitsPerCarton: upc
      });
      totalCartons += qty;
      totalCbm += rowCbm;
      totalKg += rowKg;
      totalUnits += rowUnits;
    }

    var volKg = totalCbm * 1000000 / AIR_DIVISOR;
    var chargeableKg = Math.max(totalKg, volKg);
    var wm = Math.max(totalCbm, totalKg / 1000);

    var cont = [];
    for (var ci = 0; ci < CONTAINERS.length; ci++) {
      var cf = CONTAINERS[ci];
      var need = totalCbm > 0 ? Math.ceil(totalCbm / cf.cbm - 1e-9) : 0;
      cont.push({
        key: cf.key, label: cf.label, cap: cf.cbm,
        fill: totalCbm / cf.cbm * 100, need: need, spare: need * cf.cbm - totalCbm
      });
    }

    var goodsUSD = Math.max(0, num(s.goods));
    var fx = Math.max(0, num(s.fx));
    var rate = Math.max(0, num(s.freightRate));
    var mode = s.freightMode;
    var selC = containerBy(s.container);
    var fclCount = 0, freightUSD = 0;
    if (mode === 'amount') {
      freightUSD = rate;
    } else if (mode === 'fcl') {
      fclCount = totalCbm > 0 ? Math.ceil(totalCbm / selC.cbm - 1e-9) : 0;
      freightUSD = fclCount * rate;
    } else if (mode === 'lcl') {
      freightUSD = wm * rate;
    } else {
      freightUSD = chargeableKg * rate;
    }

    var insRate = clamp(num(s.insRate), 0, 100);
    var insUSD = (goodsUSD + freightUSD) * INS_FACTOR * insRate / 100;
    var cifUSD = goodsUSD + freightUSD + insUSD;

    var dutyRate = clamp(num(s.dutyRate), 0, 100);
    var dutyBaseVal = s.dutyBase === 'goods' ? goodsUSD : cifUSD;
    var dutyUSD = dutyBaseVal * dutyRate / 100;

    var vatRate = clamp(num(s.vatRate), 0, 100);
    var vatUSD = (cifUSD + dutyUSD) * vatRate / 100;

    var term = Math.max(0, num(s.term));
    var broker = Math.max(0, num(s.broker));
    var truck = Math.max(0, num(s.truck));
    var bank = Math.max(0, num(s.bank));
    var destLocal = term + broker + truck + bank;

    var goodsL = goodsUSD * fx;
    var freightL = freightUSD * fx;
    var insL = insUSD * fx;
    var dutyL = dutyUSD * fx;
    var vatL = vatUSD * fx;
    var cifL = cifUSD * fx;

    var vatRecover = !!s.vatRecover;
    var recoverableVat = vatRecover ? vatL : 0;
    var landedLocal = goodsL + freightL + insL + dutyL + destLocal + (vatRecover ? 0 : vatL);
    var cashLocal = goodsL + freightL + insL + dutyL + vatL + destLocal;

    var landedUSD = fx > 0 ? landedLocal / fx : 0;
    var perUnit = totalUnits > 0 ? landedLocal / totalUnits : 0;
    var perUnitCash = totalUnits > 0 ? cashLocal / totalUnits : 0;
    var goodsPerUnit = totalUnits > 0 ? goodsL / totalUnits : 0;
    var addOnPct = goodsL > 0 ? (landedLocal - goodsL) / goodsL * 100 : 0;

    var price = Math.max(0, num(s.price));
    var target = clamp(num(s.target), 0, 95);
    var revenue = price * totalUnits;
    var grossProfit = revenue - landedLocal;
    var marginPct = revenue > 0 ? grossProfit / revenue * 100 : 0;
    var markupPct = landedLocal > 0 ? grossProfit / landedLocal * 100 : 0;
    var targetPrice = perUnit / (1 - target / 100);
    var belowCost = price > 0 && totalUnits > 0 && price < perUnit;

    var rates = DUTY_RATES.slice();
    var hasCur = false;
    for (var di = 0; di < rates.length; di++) {
      if (Math.abs(rates[di] - dutyRate) < 0.001) hasCur = true;
    }
    if (!hasCur) rates.push(dutyRate);
    rates.sort(function (a, b) { return a - b; });

    var dutyTable = [];
    for (var k = 0; k < rates.length; k++) {
      var dr = rates[k];
      var dutyRowUSD = dutyBaseVal * dr / 100;
      var vatRowUSD = (cifUSD + dutyRowUSD) * vatRate / 100;
      var landedRow = goodsL + freightL + insL + dutyRowUSD * fx + destLocal + (vatRecover ? 0 : vatRowUSD * fx);
      dutyTable.push({
        rate: dr, dutyUSD: dutyRowUSD, dutyL: dutyRowUSD * fx, vatL: vatRowUSD * fx,
        landed: landedRow, perUnit: totalUnits > 0 ? landedRow / totalUnits : 0,
        isCur: Math.abs(dr - dutyRate) < 0.001
      });
    }

    return {
      rows: rows,
      totalCartons: totalCartons, totalCbm: totalCbm, totalKg: totalKg, totalUnits: totalUnits,
      volKg: volKg, chargeableKg: chargeableKg, wm: wm,
      cont: cont, contKey: selC.key, contLabel: selC.label, contCap: selC.cbm,
      fclCount: fclCount,
      fx: fx, goodsUSD: goodsUSD, freightMode: mode, freightRate: rate, freightUSD: freightUSD,
      insRate: insRate, insUSD: insUSD, cifUSD: cifUSD,
      dutyRate: dutyRate, dutyBase: s.dutyBase === 'goods' ? 'goods' : 'cif', dutyUSD: dutyUSD,
      vatRate: vatRate, vatUSD: vatUSD,
      term: term, broker: broker, truck: truck, bank: bank, destLocal: destLocal,
      goodsL: goodsL, freightL: freightL, insL: insL, dutyL: dutyL, vatL: vatL, cifL: cifL,
      vatRecover: vatRecover, recoverableVat: recoverableVat,
      landedLocal: landedLocal, cashLocal: cashLocal, landedUSD: landedUSD,
      perUnit: perUnit, perUnitCash: perUnitCash, goodsPerUnit: goodsPerUnit, addOnPct: addOnPct,
      price: price, target: target, revenue: revenue, grossProfit: grossProfit,
      marginPct: marginPct, markupPct: markupPct, targetPrice: targetPrice, belowCost: belowCost,
      dutyTable: dutyTable
    };
  }

  /* ---------- carton rows ---------- */

  function unitLabels() {
    return state.unitSys === 'imperial'
      ? { len: T.unitIn, wt: T.unitLb }
      : { len: T.unitCm, wt: T.unitKg };
  }

  function cartonRowHtml(row, i, c) {
    var u = unitLabels();
    var h = '';
    h += '<div class="sku-row" data-index="' + i + '">';
    h += '<div class="sku-head">';
    h += '<span class="sku-num">#' + (i + 1) + '</span>';
    h += '<input class="sku-name" data-field="name" type="text" maxlength="40" value="' + esc(row.name || '') + '" placeholder="' + esc(T.namePh) + '" aria-label="' + esc(T.namePh) + '">';
    h += '<button type="button" class="sku-del" data-action="remove" aria-label="' + esc(T.removeRow) + '">×</button>';
    h += '</div>';
    h += '<div class="sku-grid">';
    h += skuCell('l', T.lLbl + ' (' + u.len + ')', row.l);
    h += skuCell('w', T.wLbl + ' (' + u.len + ')', row.w);
    h += skuCell('h', T.hLbl + ' (' + u.len + ')', row.h);
    h += skuCell('qty', T.qtyLbl, row.qty);
    h += skuCell('kg', T.kgLbl + ' (' + u.wt + ')', row.kg);
    h += skuCell('units', T.unitsLbl, row.units);
    h += '</div>';
    h += '<div class="sku-out">';
    h += '<span>' + esc(T.cbmPer) + ' <b data-out="cbmPer">—</b></span>';
    h += '<span>' + esc(T.rowCbm) + ' <b data-out="cbm">—</b></span>';
    h += '<span>' + esc(T.rowKg) + ' <b data-out="kg">—</b></span>';
    h += '</div>';
    h += '</div>';
    return h;
  }

  function skuCell(field, label, value) {
    var step = field === 'units' ? '1' : '0.1';
    return '<label class="sku-cell"><span class="sku-cell-label">' + esc(label) + '</span>' +
      '<span class="sku-input"><input data-field="' + field + '" type="number" inputmode="decimal" min="0" step="' + step + '" value="' + esc(value) + '" aria-label="' + esc(label) + '"></span></label>';
  }

  function renderCartons() {
    var wrap = document.getElementById('carton-rows');
    if (!wrap) return;
    var c = compute(state);
    var h = '';
    for (var i = 0; i < state.rows.length; i++) h += cartonRowHtml(state.rows[i], i, c);
    wrap.innerHTML = h;
    updateRowOutputs(c);
    var addBtn = document.getElementById('btn-add-row');
    if (addBtn) addBtn.disabled = state.rows.length >= MAX_ROWS;
  }

  function updateRowOutputs(c) {
    var wrap = document.getElementById('carton-rows');
    if (!wrap) return;
    var nodes = wrap.querySelectorAll('.sku-row');
    for (var i = 0; i < nodes.length; i++) {
      var rc = c.rows[i];
      if (!rc) continue;
      setOut(nodes[i], 'cbmPer', fmtM3(rc.cbmPer, 4));
      setOut(nodes[i], 'cbm', fmtM3(rc.cbm, 4));
      setOut(nodes[i], 'kg', fmtNum(rc.kg, 1) + ' kg');
    }
  }

  function setOut(rowEl, key, text) {
    var el = rowEl.querySelector('[data-out="' + key + '"]');
    if (el) el.textContent = text;
  }

  /* ---------- rendering: summary ---------- */

  var calcCache = null;

  function stat(label, valueHtml, sub) {
    var h = '<div class="stat"><dt>' + label + '</dt><dd>' + valueHtml;
    if (sub) h += '<span class="stat-sub">' + sub + '</span>';
    h += '</dd></div>';
    return h;
  }

  function gaugeRow(label, pct, amountText, cls) {
    var w = clamp(pct, 0, 100);
    return '<div class="gauge-row"><div class="gauge-head"><span class="gauge-label">' + label +
      '</span><span class="gauge-val">' + fmtPct(pct) + ' · ' + amountText + '</span></div>' +
      '<div class="gauge-track"><span class="gauge-fill ' + cls + '" style="width:' + w.toFixed(1) + '%"></span></div></div>';
  }

  function renderSummary(c) {
    var el = document.getElementById('summary-body');
    if (!el) return;
    var S = T.sum;
    var h = '';

    h += '<div class="result-head"><span class="result-title">' + esc(S.title) + '</span><span class="badges">';
    h += '<span class="badge">' + esc(S.badgeCbm) + ' ' + fmtM3(c.totalCbm) + '</span>';
    h += '<span class="badge">' + esc(S.badgeUnits) + ' ' + fmtNum(Math.round(c.totalUnits), 0) + esc(S.ea) + '</span>';
    h += '<span class="badge">' + esc(S.badgeFill) + ' ' + fmtPct(c.cont[0].fill) + '</span>';
    h += '</span></div>';

    h += '<div class="result-total">' + money(c.landedLocal) + '</div>';

    h += '<p class="result-caption">';
    if (c.totalCbm > 0 || c.goodsUSD > 0) {
      h += T.sumLine.landed + ' · ' + T.sumLine.perUnit + ' <b>' + fmtUnit(c.perUnit) + '</b> · ' +
        T.sumLine.price + ' ' + fmtUnit(c.price) + ' → ' + T.sumLine.margin + ' <b>' + fmtNum(c.marginPct, 1) + '%</b>';
    } else {
      h += esc(S.infoEmpty);
    }
    h += '</p>';

    h += '<dl class="stat-grid">';
    h += stat(esc(S.unitCost), fmtUnit(c.perUnit), esc(S.unitCostSub(c)));
    h += stat(esc(S.cash), money(c.cashLocal), esc(S.cashSub(c)));
    h += stat(esc(S.cif), money(c.cifL), esc(S.cifSub(c)));
    h += stat(esc(S.duty) + ' (' + fmtNum(c.dutyRate, 1) + '%)', money(c.dutyL), esc(S.dutySub(c)));
    h += stat(esc(S.vat) + ' (' + fmtNum(c.vatRate, 1) + '%)', money(c.vatL), esc(S.vatSub(c)));
    h += stat(esc(S.dest), money(c.destLocal), esc(S.destSub));
    h += stat(esc(S.price), fmtUnit(c.price), esc(S.priceSub(c)));
    h += stat(esc(S.target(c.target)), fmtUnit(c.targetPrice), esc(S.targetSub(c)));
    h += '</dl>';

    if (c.landedLocal > 0) {
      h += '<div class="gauge">';
      h += '<div class="gauge-head"><span class="gauge-label">' + esc(S.gaugeTitle) + '</span></div>';
      h += gaugeRow(esc(S.gGoods), c.goodsL / c.landedLocal * 100, fmtCompact(c.goodsL), 'gauge-avg');
      h += gaugeRow(esc(S.gFreight), (c.freightL + c.insL) / c.landedLocal * 100, fmtCompact(c.freightL + c.insL), 'gauge-profit');
      h += gaugeRow(esc(S.gDuty), c.dutyL / c.landedLocal * 100, fmtCompact(c.dutyL), 'gauge-bep');
      h += gaugeRow(esc(S.gDest), c.destLocal / c.landedLocal * 100, fmtCompact(c.destLocal), 'gauge-avg');
      h += '</div>';
    }

    if (c.belowCost) {
      h += '<div class="notice notice-warn">' + S.warnBelow(c) + '</div>';
    } else if (c.totalUnits > 0 && c.price > 0) {
      h += '<div class="notice notice-ok">' + S.okMargin(c) + '</div>';
    }

    if (c.vatRecover && c.vatL > 0) h += '<div class="notice notice-info">' + S.warnVat(c) + '</div>';
    if (c.freightMode === 'air' && c.volKg > c.totalKg) h += '<div class="notice notice-info">' + S.warnAir(c) + '</div>';
    if (c.totalCbm === 0 && c.totalKg === 0 && c.totalUnits === 0) h += '<div class="notice notice-info">' + esc(S.infoEmpty) + '</div>';

    el.innerHTML = h;
  }

  /* ---------- rendering: comparison cards ---------- */

  function compareCard(tag, total, real, rows, active) {
    var h = '<div class="compare-card is-static' + (active ? ' is-active' : '') + '">';
    h += '<span class="compare-years">' + esc(tag) + '</span>';
    h += '<strong class="compare-total">' + total + '</strong>';
    h += '<p class="compare-real">' + real + '</p>';
    h += '<div class="compare-rows">';
    for (var i = 0; i < rows.length; i++) {
      h += '<div class="compare-row"><span class="ck">' + esc(rows[i][0]) + '</span><span class="cv">' + rows[i][1] + '</span></div>';
    }
    h += '</div></div>';
    return h;
  }

  function renderCompare(c) {
    var el = document.getElementById('compare-body');
    if (!el) return;
    var C = T.cmp;
    var h = '<div class="compare-grid compare-5">';
    for (var i = 0; i < c.cont.length; i++) {
      var k = c.cont[i];
      var active = (c.freightMode === 'fcl' && k.key === c.contKey);
      var real = k.need > 0 ? esc(C.need(fmtNum(k.need, 0))) + ' · ' + esc(C.spare) + ' ' + fmtM3(Math.max(0, k.spare)) : esc(C.empty);
      h += compareCard(
        k.label + ' · ' + fmtM3(k.cap, 0),
        fmtPct(k.fill),
        real,
        [
          [C.cap, fmtM3(k.cap, 1)],
          [C.cargo, fmtM3(c.totalCbm)],
          [C.wt, fmtNum(c.totalKg, 0) + ' kg']
        ],
        active
      );
    }
    h += compareCard(
      C.lclTitle,
      fmtNum(c.wm, 2) + ' W/M',
      esc(C.basis),
      [
        [C.volume, fmtM3(c.totalCbm)],
        [C.tonnes, fmtNum(c.totalKg / 1000, 2) + ' t'],
        [C.wm, fmtNum(c.wm, 2)]
      ],
      c.freightMode === 'lcl'
    );
    h += compareCard(
      C.airTitle,
      fmtNum(c.chargeableKg, 0) + ' kg',
      esc(C.basisAir),
      [
        [C.actual, fmtNum(c.totalKg, 0) + ' kg'],
        [C.volWt, fmtNum(c.volKg, 0) + ' kg'],
        [C.chargeable, fmtNum(c.chargeableKg, 0) + ' kg']
      ],
      c.freightMode === 'air'
    );
    h += '</div>';
    el.innerHTML = h;
  }

  /* ---------- rendering: EXW → CIF → DDP ladder ---------- */

  function renderLadder(c) {
    var el = document.getElementById('ladder-body');
    if (!el) return;
    var L = T.lad;
    var base = c.landedLocal > 0 ? c.landedLocal : 0;
    function share(v) { return base > 0 ? fmtNum(v / base * 100, 1) + '%' : '—'; }
    function row(cls, label, usdVal, localVal, shareVal) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + label + '</th><td class="num">' +
        fmtUSD(usdVal) + '</td><td class="num">' + localVal + '</td><td class="num">' + shareVal + '</td></tr>';
    }
    var h = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>' +
      '<th>' + esc(L.colItem) + '</th><th class="num">' + esc(L.colUsd) + '</th><th class="num">' + esc(L.colLocal) + '</th><th class="num">' + esc(L.colShare) + '</th></tr></thead><tbody>';
    h += row('', esc(L.goods), c.goodsUSD, fmtExact(c.goodsL), share(c.goodsL));
    h += row('', esc(L.freight), c.freightUSD, fmtExact(c.freightL), share(c.freightL));
    h += row('', esc(L.ins), c.insUSD, fmtExact(c.insL), share(c.insL));
    h += row('is-current', esc(L.cif), c.cifUSD, fmtExact(c.cifL), share(c.cifL));
    h += row('', esc(L.duty) + ' (' + fmtNum(c.dutyRate, 1) + '%)', c.dutyUSD, fmtExact(c.dutyL), share(c.dutyL));
    h += row('', esc(L.vat) + ' (' + fmtNum(c.vatRate, 1) + '%)', c.vatUSD, fmtExact(c.vatL) + (c.vatRecover ? ' · ' + esc(L.recover) : ''), '—');
    h += row('', esc(L.dest), c.fx > 0 ? c.destLocal / c.fx : 0, fmtExact(c.destLocal), share(c.destLocal));
    h += '</tbody><tfoot>';
    h += row('', esc(L.landed), c.landedUSD, fmtExact(c.landedLocal), '100%');
    h += row('', esc(L.cash), c.fx > 0 ? c.cashLocal / c.fx : 0, fmtExact(c.cashLocal), '—');
    h += '</tfoot></table></div><p class="compare-note">' + esc(L.note) + '</p>';
    el.innerHTML = h;
  }

  /* ---------- rendering: duty-rate table ---------- */

  function renderDutyTable(c) {
    var el = document.getElementById('duty-table-body');
    if (!el) return;
    var D = T.duty;
    var h = '<div class="table-wrap"><table class="data-table limit-table"><thead><tr>' +
      '<th>' + esc(D.colRate) + '</th><th class="num">' + esc(D.colDuty) + '</th><th class="num">' + esc(D.colVat) + '</th>' +
      '<th class="num">' + esc(D.colLanded) + '</th><th class="num">' + esc(D.colUnit) + '</th></tr></thead><tbody>';
    for (var i = 0; i < c.dutyTable.length; i++) {
      var r = c.dutyTable[i];
      var cls = r.isCur ? ' class="is-cur"' : '';
      h += '<tr' + cls + '><th>' + fmtNum(r.rate, 1) + '%' + (r.isCur ? ' <span class="cell-badge">' + esc(D.cur) + '</span>' : '') + '</th>' +
        '<td class="num">' + fmtExact(r.dutyL) + '</td>' +
        '<td class="num">' + fmtExact(r.vatL) + '</td>' +
        '<td class="num">' + fmtExact(r.landed) + '</td>' +
        '<td class="num">' + fmtUnit(r.perUnit) + '</td></tr>';
    }
    h += '</tbody></table></div><p class="compare-note">' + esc(D.note) + '</p>';
    el.innerHTML = h;
  }

  /* ---------- freight field label/help ---------- */

  function updateFreightUi(c) {
    var lab = document.getElementById('freight-rate-label');
    if (lab) lab.textContent = T.freightRateLabel[c.freightMode] || T.freightRateLabel.amount;
    var help = document.getElementById('freight-help');
    if (help) {
      var fn = T.freightHelp[c.freightMode] || T.freightHelp.amount;
      help.textContent = fn(c);
    }
    var fclBox = document.getElementById('fcl-box');
    if (fclBox) fclBox.hidden = (c.freightMode !== 'fcl');
  }

  /* ---------- form sync ---------- */

  function setInputValue(id, v) {
    var el = document.getElementById(id);
    if (!el) return;
    if (document.activeElement === el) return;
    el.value = v;
  }

  function syncChips(selector, attr, value) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var v = parseFloat(nodes[i].getAttribute(attr));
      if (Math.abs(v - value) < 0.0001) nodes[i].classList.add('is-active');
      else nodes[i].classList.remove('is-active');
    }
  }

  function setRadios(name, value) {
    var radios = document.querySelectorAll('input[name="' + name + '"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === value);
  }

  function syncForm() {
    setInputValue('in-fx', state.fx);
    setInputValue('in-goods', state.goods);
    setInputValue('in-freight', state.freightRate);
    setInputValue('in-ins', state.insRate);
    setInputValue('in-duty', state.dutyRate);
    setInputValue('in-vat', state.vatRate);
    setInputValue('in-term', state.term);
    setInputValue('in-broker', state.broker);
    setInputValue('in-truck', state.truck);
    setInputValue('in-bank', state.bank);
    setInputValue('in-price', state.price);
    setInputValue('in-target', state.target);
    var cb = document.getElementById('in-vat-recover');
    if (cb) cb.checked = !!state.vatRecover;
    setRadios('unitsys', state.unitSys);
    setRadios('freightmode', state.freightMode);
    setRadios('container', state.container);
    setRadios('dutybase', state.dutyBase);
    syncChips('#fx-chips .chip', 'data-fx', num(state.fx));
    syncChips('#duty-chips .chip', 'data-duty', num(state.dutyRate));
    syncChips('#vat-chips .chip', 'data-vat', num(state.vatRate));
    syncChips('#target-chips .chip', 'data-target', num(state.target));
  }

  /* ---------- storage & URL ---------- */

  var urlTimer = null;

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function cleanRows(rows) {
    var out = [];
    if (!Array.isArray(rows)) return out;
    for (var i = 0; i < rows.length && i < MAX_ROWS; i++) {
      var r = rows[i] || {};
      out.push({
        name: String(r.name == null ? '' : r.name).slice(0, 40),
        l: Math.max(0, num(r.l)), w: Math.max(0, num(r.w)), h: Math.max(0, num(r.h)),
        qty: Math.max(0, num(r.qty)), kg: Math.max(0, num(r.kg)), units: Math.max(0, num(r.units))
      });
    }
    if (!out.length) out.push({ name: '', l: 40, w: 30, h: 30, qty: 10, kg: 8, units: 12 });
    return out;
  }

  function loadStorage() {
    try {
      var rawStore = localStorage.getItem(STORAGE_KEY);
      if (!rawStore) return false;
      var o = JSON.parse(rawStore);
      if (!o || typeof o !== 'object') return false;
      if (o.unitSys === 'metric' || o.unitSys === 'imperial') state.unitSys = o.unitSys;
      if (o.rows) state.rows = cleanRows(o.rows);
      if (o.fx != null) state.fx = Math.max(0, num(o.fx));
      if (o.goods != null) state.goods = Math.max(0, num(o.goods));
      if (o.freightMode === 'amount' || o.freightMode === 'fcl' || o.freightMode === 'lcl' || o.freightMode === 'air') state.freightMode = o.freightMode;
      if (o.freightRate != null) state.freightRate = Math.max(0, num(o.freightRate));
      if (o.container === 'c20' || o.container === 'c40' || o.container === 'c40hc') state.container = o.container;
      if (o.insRate != null) state.insRate = clamp(num(o.insRate), 0, 100);
      if (o.dutyBase === 'cif' || o.dutyBase === 'goods') state.dutyBase = o.dutyBase;
      if (o.dutyRate != null) state.dutyRate = clamp(num(o.dutyRate), 0, 100);
      if (o.vatRate != null) state.vatRate = clamp(num(o.vatRate), 0, 100);
      if (o.vatRecover != null) state.vatRecover = !!o.vatRecover;
      if (o.term != null) state.term = Math.max(0, num(o.term));
      if (o.broker != null) state.broker = Math.max(0, num(o.broker));
      if (o.truck != null) state.truck = Math.max(0, num(o.truck));
      if (o.bank != null) state.bank = Math.max(0, num(o.bank));
      if (o.price != null) state.price = Math.max(0, num(o.price));
      if (o.target != null) state.target = clamp(num(o.target), 0, 95);
      return true;
    } catch (e) { return false; }
  }

  function rowsToParam() {
    var parts = [];
    for (var i = 0; i < state.rows.length; i++) {
      var r = state.rows[i];
      parts.push([encodeURIComponent(r.name || ''), trimNum(num(r.l)), trimNum(num(r.w)), trimNum(num(r.h)), trimNum(num(r.qty)), trimNum(num(r.kg)), trimNum(num(r.units))].join('~'));
    }
    return parts.join('|');
  }

  function rowsFromParam(s) {
    var out = [];
    var parts = String(s).split('|');
    for (var i = 0; i < parts.length && i < MAX_ROWS; i++) {
      var f = parts[i].split('~');
      if (f.length < 7) continue;
      out.push({
        name: decodeURIComponent(f[0] || '').slice(0, 40),
        l: Math.max(0, num(f[1])), w: Math.max(0, num(f[2])), h: Math.max(0, num(f[3])),
        qty: Math.max(0, num(f[4])), kg: Math.max(0, num(f[5])), units: Math.max(0, num(f[6]))
      });
    }
    return out;
  }

  function stateToParams() {
    var p = [];
    p.push('u=' + (state.unitSys === 'imperial' ? 'i' : 'm'));
    p.push('r=' + rowsToParam());
    p.push('fx=' + trimNum(num(state.fx)));
    p.push('g=' + trimNum(num(state.goods)));
    p.push('fm=' + state.freightMode);
    p.push('fr=' + trimNum(num(state.freightRate)));
    p.push('c=' + state.container);
    p.push('ins=' + trimNum(num(state.insRate)));
    p.push('db=' + state.dutyBase);
    p.push('d=' + trimNum(num(state.dutyRate)));
    p.push('v=' + trimNum(num(state.vatRate)));
    p.push('vr=' + (state.vatRecover ? '1' : '0'));
    p.push('t=' + trimNum(num(state.term)));
    p.push('b=' + trimNum(num(state.broker)));
    p.push('tk=' + trimNum(num(state.truck)));
    p.push('bk=' + trimNum(num(state.bank)));
    p.push('p=' + trimNum(num(state.price)));
    p.push('m=' + trimNum(num(state.target)));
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
    if (q.has('u')) { state.unitSys = q.get('u') === 'i' ? 'imperial' : 'metric'; touched = true; }
    if (q.has('r')) {
      var rows = rowsFromParam(q.get('r'));
      if (rows.length) { state.rows = rows; touched = true; }
    }
    if (q.has('fx')) { state.fx = Math.max(0, num(q.get('fx'))); touched = true; }
    if (q.has('g')) { state.goods = Math.max(0, num(q.get('g'))); touched = true; }
    if (q.has('fm')) { var fm = q.get('fm'); if (fm === 'amount' || fm === 'fcl' || fm === 'lcl' || fm === 'air') { state.freightMode = fm; touched = true; } }
    if (q.has('fr')) { state.freightRate = Math.max(0, num(q.get('fr'))); touched = true; }
    if (q.has('c')) { var cc = q.get('c'); if (cc === 'c20' || cc === 'c40' || cc === 'c40hc') { state.container = cc; touched = true; } }
    if (q.has('ins')) { state.insRate = clamp(num(q.get('ins')), 0, 100); touched = true; }
    if (q.has('db')) { var db = q.get('db'); if (db === 'cif' || db === 'goods') { state.dutyBase = db; touched = true; } }
    if (q.has('d')) { state.dutyRate = clamp(num(q.get('d')), 0, 100); touched = true; }
    if (q.has('v')) { state.vatRate = clamp(num(q.get('v')), 0, 100); touched = true; }
    if (q.has('vr')) { state.vatRecover = q.get('vr') !== '0'; touched = true; }
    if (q.has('t')) { state.term = Math.max(0, num(q.get('t'))); touched = true; }
    if (q.has('b')) { state.broker = Math.max(0, num(q.get('b'))); touched = true; }
    if (q.has('tk')) { state.truck = Math.max(0, num(q.get('tk'))); touched = true; }
    if (q.has('bk')) { state.bank = Math.max(0, num(q.get('bk'))); touched = true; }
    if (q.has('p')) { state.price = Math.max(0, num(q.get('p'))); touched = true; }
    if (q.has('m')) { state.target = clamp(num(q.get('m')), 0, 95); touched = true; }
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
    var c = calcCache || compute(state);
    var L = T.sumLine;
    var lines = [T.sumTitle];
    lines.push(L.cartons + ': ' + fmtNum(c.totalCartons, 0) + ' · ' + fmtM3(c.totalCbm, 4) + ' · ' + fmtNum(c.totalKg, 0) + ' kg · ' + fmtNum(c.totalUnits, 0));
    lines.push(L.cont + ': 20ft ' + fmtPct(c.cont[0].fill) + ' (' + fmtNum(c.cont[0].need, 0) + ') · 40ft ' + fmtPct(c.cont[1].fill) + ' · 40HC ' + fmtPct(c.cont[2].fill));
    lines.push(L.air + ': ' + fmtNum(c.chargeableKg, 0) + ' kg (' + L.volKg + ' ' + fmtNum(c.volKg, 0) + ' kg, ' + fmtNum(c.totalKg, 0) + ' kg) · ' + L.wm + ' ' + fmtNum(c.wm, 2));
    lines.push(L.cif + ': ' + fmtUSD(c.cifUSD) + ' (' + fmtExact(c.cifL) + ')');
    lines.push(L.duty + ' ' + fmtNum(c.dutyRate, 1) + '%: ' + fmtUSD(c.dutyUSD) + ' (' + fmtExact(c.dutyL) + ') · ' + L.vat + ' ' + fmtNum(c.vatRate, 1) + '%: ' + fmtUSD(c.vatUSD) + ' (' + fmtExact(c.vatL) + ')');
    lines.push(L.dest + ': ' + fmtExact(c.destLocal));
    lines.push(L.landed + ': ' + fmtExact(c.landedLocal) + ' · ' + L.perUnit + ' ' + fmtUnit(c.perUnit));
    lines.push(L.cash + ': ' + fmtExact(c.cashLocal) + ' · ' + L.perUnitCash + ' ' + fmtUnit(c.perUnitCash));
    lines.push(L.price + ' ' + fmtUnit(c.price) + ' → ' + L.margin + ' ' + fmtNum(c.marginPct, 1) + '% · ' + L.markup + ' ' + fmtNum(c.markupPct, 1) + '% · ' + L.target + ' (' + fmtNum(c.target, 0) + '%) ' + fmtUnit(c.targetPrice));
    lines.push(T.shareTail + ': ' + shareUrl());
    return lines.join('\n');
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    loadDefaults();
    syncForm();
    renderCartons();
    render();
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    toast(T.resetDone);
  }

  function toggleThemeBtn() {
    var next = htmlEl.dataset.theme === 'dark' ? 'light' : 'dark';
    htmlEl.dataset.theme = next;
    try { localStorage.setItem('web-tools:theme', next); } catch (e) {}
  }

  /* ---------- main render ---------- */

  function render() {
    var c = compute(state);
    calcCache = c;
    renderSummary(c);
    renderCompare(c);
    renderLadder(c);
    renderDutyTable(c);
    updateFreightUi(c);
    updateRowOutputs(c);
    saveState();
    updateUrl();
  }

  /* ---------- events ---------- */

  function bind() {
    var form = document.getElementById('calc-form');
    if (form) {
      form.addEventListener('submit', function (e) { e.preventDefault(); });

      form.addEventListener('input', function (e) {
        var t = e.target;
        if (!t) return;
        if (t.closest && t.closest('.sku-row')) {
          var rowEl = t.closest('.sku-row');
          var i = parseInt(rowEl.getAttribute('data-index'), 10);
          var field = t.getAttribute('data-field');
          if (!state.rows[i] || !field) return;
          if (field === 'name') state.rows[i].name = t.value.slice(0, 40);
          else state.rows[i][field] = Math.max(0, num(t.value));
          render();
          return;
        }
        if (!t.id) return;
        switch (t.id) {
          case 'in-fx': state.fx = Math.max(0, num(t.value)); syncChips('#fx-chips .chip', 'data-fx', state.fx); break;
          case 'in-goods': state.goods = Math.max(0, num(t.value)); break;
          case 'in-freight': state.freightRate = Math.max(0, num(t.value)); break;
          case 'in-ins': state.insRate = num(t.value); break;
          case 'in-duty': state.dutyRate = num(t.value); syncChips('#duty-chips .chip', 'data-duty', state.dutyRate); break;
          case 'in-vat': state.vatRate = num(t.value); syncChips('#vat-chips .chip', 'data-vat', state.vatRate); break;
          case 'in-term': state.term = Math.max(0, num(t.value)); break;
          case 'in-broker': state.broker = Math.max(0, num(t.value)); break;
          case 'in-truck': state.truck = Math.max(0, num(t.value)); break;
          case 'in-bank': state.bank = Math.max(0, num(t.value)); break;
          case 'in-price': state.price = Math.max(0, num(t.value)); break;
          case 'in-target': state.target = num(t.value); syncChips('#target-chips .chip', 'data-target', state.target); break;
          default: return;
        }
        render();
      });

      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!t) return;
        if (t.name === 'freightmode' && t.checked) { state.freightMode = t.value; render(); }
        else if (t.name === 'container' && t.checked) { state.container = t.value; render(); }
        else if (t.name === 'dutybase' && t.checked) { state.dutyBase = t.value; render(); }
        else if (t.name === 'unitsys' && t.checked) { switchUnits(t.value); }
        else if (t.id === 'in-vat-recover') { state.vatRecover = !!t.checked; render(); }
      });
    }

    var rowsWrap = document.getElementById('carton-rows');
    if (rowsWrap) {
      rowsWrap.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-action="remove"]') : null;
        if (!btn) return;
        var rowEl = btn.closest('.sku-row');
        var i = parseInt(rowEl.getAttribute('data-index'), 10);
        if (state.rows.length <= 1) {
          state.rows = [{ name: '', l: 0, w: 0, h: 0, qty: 0, kg: 0, units: 0 }];
        } else {
          state.rows.splice(i, 1);
        }
        renderCartons();
        render();
      });
    }

    var addBtn = document.getElementById('btn-add-row');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (state.rows.length >= MAX_ROWS) { toast(T.maxRows); return; }
        var prev = state.rows[state.rows.length - 1] || {};
        state.rows.push({
          name: '', l: num(prev.l) || 40, w: num(prev.w) || 30, h: num(prev.h) || 30,
          qty: 10, kg: num(prev.kg) || 8, units: num(prev.units) || 12
        });
        renderCartons();
        render();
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
    chipGroup('duty-chips', 'data-duty', function (v) { state.dutyRate = v; });
    chipGroup('vat-chips', 'data-vat', function (v) { state.vatRate = v; });
    chipGroup('target-chips', 'data-target', function (v) { state.target = v; });

    var bReset = document.getElementById('btn-reset');
    if (bReset) bReset.addEventListener('click', resetAll);
    var bCopy = document.getElementById('btn-copy');
    if (bCopy) bCopy.addEventListener('click', function () { copyText(buildSummaryText(), T.copied); });
    var bLink = document.getElementById('btn-link');
    if (bLink) bLink.addEventListener('click', function () { copyText(shareUrl(), T.linkCopied); });
    var bTheme = document.getElementById('btn-theme');
    if (bTheme) bTheme.addEventListener('click', toggleThemeBtn);
  }

  function switchUnits(next) {
    var to = next === 'imperial' ? 'imperial' : 'metric';
    if (to === state.unitSys) return;
    var convert = (state.unitSys === 'metric' && to === 'imperial');
    for (var i = 0; i < state.rows.length; i++) {
      var r = state.rows[i];
      if (convert) {
        r.l = Math.round(num(r.l) / CM_PER_IN * 10) / 10;
        r.w = Math.round(num(r.w) / CM_PER_IN * 10) / 10;
        r.h = Math.round(num(r.h) / CM_PER_IN * 10) / 10;
        r.kg = Math.round(num(r.kg) / KG_PER_LB * 10) / 10;
      } else {
        r.l = Math.round(num(r.l) * CM_PER_IN * 10) / 10;
        r.w = Math.round(num(r.w) * CM_PER_IN * 10) / 10;
        r.h = Math.round(num(r.h) * CM_PER_IN * 10) / 10;
        r.kg = Math.round(num(r.kg) * KG_PER_LB * 10) / 10;
      }
    }
    state.unitSys = to;
    setRadios('unitsys', to);
    renderCartons();
    render();
  }

  function init() {
    loadStorage();
    readParams();
    syncForm();
    renderCartons();
    bind();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
