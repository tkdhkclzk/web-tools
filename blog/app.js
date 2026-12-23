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

  /* ---------- Blog list: category filter + live search ---------- */
  var grid = document.getElementById('posts-grid');
  if (!grid) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.post-card'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('.filter-chip'));
  var search = document.getElementById('blog-search');
  var countEl = document.getElementById('result-count');
  var emptyEl = document.getElementById('empty-state');
  var state = { filter: 'all', query: '' };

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
