/* Shared EN/JA header form matching the Korean calculator pages. */
(function () {
  function init() {
    if (document.querySelector('.hina-nav')) return;
    var h1 = document.querySelector('h1');
    if (!h1 || !h1.parentNode) return;
    var lang = (document.documentElement.lang || '').toLowerCase().indexOf('ja') === 0 ? 'ja' : 'en';
    var parts = location.pathname.split('/').filter(Boolean);
    var tool = parts.length >= 2 ? parts[parts.length - 2] : '';
    if (tool === 'en' || tool === 'ja') tool = parts[parts.length - 3] || '';
    var cats = {
      'stock-dividend-calculator': ['Investing & Stocks', '投資・株式'],
      'compound-growth-calculator': ['Investing & Growth', '投資・複利'],
      'loan-interest-calculator': ['Loans & Repayment', 'ローン・返済'],
      'market-chart': ['Market Data', '相場データ'],
      'stock-average-calculator': ['Investing & Stocks', '投資・株式'],
      'dsr-mortgage-calculator': ['Loans & Repayment', '住宅ローン・返済'],
      'us-stock-tax-calculator': ['Tax', '税金'],
      'isa-pension-tax-calculator': ['Tax & Pension', '税金・年金'],
      'year-end-tax-calculator': ['Tax', '税金'],
      'card-deduction-limit-calculator': ['Tax', '税金'],
      'pdf-merge-compress': ['Documents', 'ドキュメント'],
      'image-compressor': ['Images', '画像'],
      'qr-code-generator': ['Utilities', 'ユーティリティ'],
      'cbm-landed-cost-calculator': ['Trade & Logistics', '貿易・物流'],
      'toolkits': ['Trade & Finance', '貿易・金融']
    };
    var cat = (cats[tool] || ['Tools', 'ツール'])[lang === 'ja' ? 1 : 0];
    var labels = lang === 'ja'
      ? ['\u2190 一覧へ', 'ハブ', '相場チャート', 'ツール', '無料・インストール不要・登録不要']
      : ['\u2190 All tools', 'Hub', 'Market chart', 'Tools', 'Free \u00b7 No install \u00b7 No sign-up'];
    var nav = document.createElement('nav');
    nav.className = 'hina-nav';
    nav.setAttribute('aria-label', labels[3]);
    nav.innerHTML =
      '<a href="../../' + lang + '/">' + labels[0] + '</a>' +
      '<a href="../../toolkits/' + lang + '/">' + labels[1] + '</a>' +
      '<a href="../../market-chart/' + lang + '/">' + labels[2] + '</a>' +
      '<a href="../../' + lang + '/#tools">' + labels[3] + '</a>';
    var chips = document.createElement('div');
    chips.className = 'hina-chips';
    chips.innerHTML = '<span class="hina-chip">' + cat + '</span>' +
      '<span class="hina-chip">' + labels[4] + '</span>';
    var parent = h1.parentNode;
    parent.querySelectorAll('.badge,.eyebrow').forEach(function (el) {
      if (el.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING) el.classList.add('hina-hide');
    });
    parent.insertBefore(nav, h1);
    parent.insertBefore(chips, h1);
    h1.classList.add('hina-title');
    var el = h1.nextElementSibling;
    while (el && el.tagName !== 'P') el = el.nextElementSibling;
    if (el) el.classList.add('hina-lead');
    document.body.classList.add('hina-page');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
