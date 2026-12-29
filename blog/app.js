(function () {
  'use strict';

  /* ---------- Theme toggle (shared key with the Web Tools Hub) ---------- */
  var THEME_KEY = 'web-tools:theme';
  var themeBtn = document.getElementById('theme-toggle');

  function syncThemeButton() {
    if (!themeBtn) return;
    var dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      syncThemeButton();
    });
    syncThemeButton();
  }

  /* ---------- Wide tables: horizontal swipe hint (mobile) ---------- */
  (function () {
    var wraps = document.querySelectorAll('.post-body .table-scroll');
    if (!wraps.length) return;
    var lang = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
    var hintText = {
      ko: '← 좌우로 밀어서 표 전체 보기 →',
      en: '← Swipe the table sideways →',
      ja: '← 左右にスワイプして表全体を見る →'
    }[lang] || '← Swipe the table sideways →';
    var updaters = [];

    Array.prototype.forEach.call(wraps, function (wrap) {
      var card = wrap.parentElement && wrap.parentElement.classList.contains('post-table-card') ? wrap.parentElement : null;
      if (card && !card.querySelector('.post-table-hint')) {
        var hint = document.createElement('div');
        hint.className = 'post-table-hint';
        hint.setAttribute('aria-hidden', 'true');
        hint.textContent = hintText;
        card.appendChild(hint);
      }
      function update() {
        var over = wrap.scrollWidth - wrap.clientWidth > 4;
        var atEnd = over && wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 4;
        wrap.classList.toggle('is-scrollable', over);
        if (card) card.classList.toggle('is-scrollable', over && !atEnd);
      }
      updaters.push(update);
      update();
      wrap.addEventListener('scroll', update, { passive: true });
    });

    function updateAll() { updaters.forEach(function (fn) { fn(); }); }
    window.addEventListener('resize', updateAll);
    window.addEventListener('load', updateAll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateAll);
  })();

  /* ---------- Blog list: category filter + live search ---------- */
  var grid = document.getElementById('posts-grid');
  if (!grid) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.post-card'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('.filter-chip'));
  var search = document.getElementById('blog-search');
  var countEl = document.getElementById('result-count');
  var emptyEl = document.getElementById('empty-state');
  var state = { filter: 'all', query: '' };

  /* ---------- Category chip counts: always derived from the actual cards ---------- */
  function syncChipCounts() {
    var counts = {};
    var labels = {};
    cards.forEach(function (card) {
      var cat = card.getAttribute('data-cat');
      if (!cat) return;
      counts[cat] = (counts[cat] || 0) + 1;
      if (!labels[cat]) {
        var badge = card.querySelector('.badge-cat');
        labels[cat] = badge ? badge.textContent.trim() : cat;
      }
    });

    var chipBox = document.querySelector('.filter-chips');
    var known = {};
    chips.forEach(function (chip) {
      var f = chip.getAttribute('data-filter');
      if (f) known[f] = true;
    });

    // A new post in a category that has no button yet gets one, so total always equals the sum.
    if (chipBox) {
      Object.keys(counts).forEach(function (cat) {
        if (known[cat]) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip';
        btn.setAttribute('data-filter', cat);
        btn.setAttribute('aria-pressed', 'false');
        btn.appendChild(document.createTextNode((labels[cat] || cat) + ' '));
        var sp = document.createElement('span');
        sp.className = 'chip-count';
        sp.textContent = '0';
        btn.appendChild(sp);
        chipBox.appendChild(btn);
        chips.push(btn);
      });
    }

    chips.forEach(function (chip) {
      var f = chip.getAttribute('data-filter') || 'all';
      var n = f === 'all' ? cards.length : (counts[f] || 0);
      var num = chip.querySelector('.chip-count');
      if (num) num.textContent = String(n);
      if (f !== 'all') chip.hidden = n === 0;
    });
  }
  syncChipCounts();

  function apply() {
    var q = state.query.trim().toLowerCase();
    var visible = 0;
    cards.forEach(function (card) {
      var catOk = state.filter === 'all' || card.getAttribute('data-cat') === state.filter;
      var hay = card.getAttribute('data-search') || '';
      var qOk = !q || hay.indexOf(q) !== -1;
      var show = catOk && qOk;
      card.hidden = !show;
      if (show) visible++;
    });
    if (countEl) {
      var tpl = countEl.getAttribute('data-template') || '{n}';
      countEl.textContent = tpl.replace('{n}', String(visible));
    }
    if (emptyEl) emptyEl.hidden = visible !== 0;
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.filter = chip.getAttribute('data-filter') || 'all';
      chips.forEach(function (c) {
        var on = c === chip;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
    });
  });

  if (search) {
    search.addEventListener('input', function () {
      state.query = search.value;
      apply();
    });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && search.value) {
        search.value = '';
        state.query = '';
        apply();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/') return;
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      e.preventDefault();
      search.focus();
    });
  }

  apply();
})();
