/* PDF Merge · Rotate · Delete · Compress — shared logic (KO / EN / JA)
   100% browser-side: PDF files never leave this device.

   pdf-lib (MIT, ../vendor/pdf-lib.min.js) assembles the output PDF.
   pdf.js (Apache-2.0, ../vendor/pdfjs/) is lazy-loaded only to draw page thumbnails.
   No build step, no network request carries file data. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var raw = (htmlEl.lang || 'ko').toLowerCase();
  var MODE = raw.indexOf('ja') === 0 ? 'ja' : (raw.indexOf('en') === 0 ? 'en' : 'ko');

  /* ---------- UI strings (dynamic) ---------- */
  var T = {
    ko: {
      loading: 'PDF를 불러오는 중…',
      errType: 'PDF 파일이 아닙니다: ',
      errEncrypted: '암호가 걸린 PDF는 열 수 없습니다: ',
      errRead: 'PDF를 읽을 수 없습니다(손상되었거나 PDF가 아님): ',
      errLib: 'PDF 엔진을 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
      noPages: '합칠 페이지가 없습니다. 삭제를 되돌리거나 PDF를 추가하세요.',
      fail: 'PDF를 만들지 못했습니다. 다른 파일로 다시 시도해 주세요.',
      done: 'PDF가 완성되어 다운로드를 시작했습니다.',
      encryptedShort: '암호 걸린 PDF 제외',
      pagesUnit: '쪽',
      rotL: '왼쪽으로 90° 회전',
      rotR: '오른쪽으로 90° 회전',
      del: '페이지 삭제',
      undel: '페이지 복원',
      up: '위로 이동',
      down: '아래로 이동',
      remove: '파일 빼기',
      delBadge: '삭제됨',
      restored: '페이지를 되돌렸습니다.',
      deletedToast: '페이지를 삭제했습니다. 다시 눌러 복원할 수 있습니다.',
      cleared: '모두 지웠습니다.',
      summary: function (nf, np, kept) { return nf + '개 파일 · 전체 ' + np + '쪽 중 ' + kept + '쪽 선택됨'; },
      thumbCap: '미리보기는 앞쪽 ' + 60 + '쪽까지만 그립니다. 나머지 페이지도 그대로 합쳐집니다.',
      thumbOff: '이 브라우저에서는 미리보기를 그릴 수 없지만, 페이지 번호로 회전·삭제·병합은 그대로 됩니다.',
      before: '원본 합계',
      after: '결과 용량',
      saved: '절감',
      imgStat: function (n, total) { return '이미지 ' + n + '/' + total + '장 재압축'; },
      imgNone: '재압축한 JPEG 이미지가 없습니다(텍스트·벡터 PDF는 무손실 정리만 적용).',
      merging: '합치는 중…',
      recompressing: '이미지 재압축 중…',
      build: 'PDF 합치기 & 다운로드',
      busy: '처리 중…',
      sizeWarn: '파일이 아주 큽니다(100MB 초과). 브라우저 메모리 한계로 느려질 수 있습니다: ',
      rotateNote: '썸네일과 버튼으로 페이지별 회전·삭제를, 파일 카드의 ↑↓로 병합 순서를 바꿉니다.'
    },
    en: {
      loading: 'Loading PDFs…',
      errType: 'Not a PDF file: ',
      errEncrypted: 'Password-protected PDFs cannot be opened: ',
      errRead: 'Could not read this PDF (damaged or not a PDF): ',
      errLib: 'The PDF engine failed to load. Please reload the page.',
      noPages: 'No pages left to merge. Restore a deleted page or add a PDF.',
      fail: 'Could not build the PDF. Please try another file.',
      done: 'PDF ready — download started.',
      encryptedShort: 'Password-protected PDF skipped',
      pagesUnit: 'pages',
      rotL: 'Rotate 90° left',
      rotR: 'Rotate 90° right',
      del: 'Delete page',
      undel: 'Restore page',
      up: 'Move up',
      down: 'Move down',
      remove: 'Remove file',
      delBadge: 'Deleted',
      restored: 'Page restored.',
      deletedToast: 'Page deleted. Press again to restore.',
      cleared: 'Everything cleared.',
      summary: function (nf, np, kept) { return nf + (nf === 1 ? ' file' : ' files') + ' · ' + kept + ' of ' + np + ' pages selected'; },
      thumbCap: 'Thumbnails are drawn for the first 60 pages only. Every other page is still merged.',
      thumbOff: 'This browser cannot draw thumbnails, but rotate, delete and merge still work by page number.',
      before: 'Original total',
      after: 'Output size',
      saved: 'Saved',
      imgStat: function (n, total) { return 'Recompressed ' + n + '/' + total + ' images'; },
      imgNone: 'No JPEG images to recompress (text/vector PDFs get the lossless repack only).',
      merging: 'Merging…',
      recompressing: 'Recompressing images…',
      build: 'Merge & download PDF',
      busy: 'Working…',
      sizeWarn: 'This file is very large (over 100MB). Browser memory limits may make it slow: ',
      rotateNote: 'Use the thumbnails and buttons to rotate or delete pages, and ↑↓ on a file card to change the merge order.'
    },
    ja: {
      loading: 'PDFを読み込み中…',
      errType: 'PDF ファイルではありません: ',
      errEncrypted: 'パスワード付きの PDF は開けません: ',
      errRead: 'PDF を読み込めません（破損、または PDF ではない）: ',
      errLib: 'PDF エンジンを読み込めませんでした。ページを再読み込みしてください。',
      noPages: '結合するページがありません。削除を戻すか PDF を追加してください。',
      fail: 'PDF を作成できませんでした。別のファイルでお試しください。',
      done: 'PDF が完成し、ダウンロードを開始しました。',
      encryptedShort: 'パスワード付き PDF は対象外',
      pagesUnit: 'ページ',
      rotL: '左に 90° 回転',
      rotR: '右に 90° 回転',
      del: 'ページを削除',
      undel: 'ページを復元',
      up: '上へ移動',
      down: '下へ移動',
      remove: 'ファイルを外す',
      delBadge: '削除済み',
      restored: 'ページを戻しました。',
      deletedToast: 'ページを削除しました。もう一度押すと復元できます。',
      cleared: 'すべて消去しました。',
      summary: function (nf, np, kept) { return nf + 'ファイル · 全 ' + np + 'ページ中 ' + kept + 'ページ選択'; },
      thumbCap: 'サムネイルは先頭 60 ページまでです。残りのページもそのまま結合されます。',
      thumbOff: 'このブラウザではサムネイルを描画できませんが、ページ番号での回転・削除・結合はそのまま使えます。',
      before: '元の合計',
      after: '出力サイズ',
      saved: '削減',
      imgStat: function (n, total) { return '画像 ' + n + '/' + total + ' 枚を再圧縮'; },
      imgNone: '再圧縮できる JPEG 画像はありません（テキスト・ベクター PDF にはロスレス整理のみ適用）。',
      merging: '結合中…',
      recompressing: '画像を再圧縮中…',
      build: 'PDF を結合してダウンロード',
      busy: '処理中…',
      sizeWarn: 'ファイルが非常に大きいです（100MB 超）。ブラウザのメモリ上限で遅くなる場合があります: ',
      rotateNote: 'サムネイルとボタンでページごとに回転・削除、ファイルカードの ↑↓ で結合順を変更します。'
    }
  }[MODE];

  var MAX_THUMBS = 60;
  var vendorBase = (document.body && document.body.getAttribute('data-vendor')) || '../vendor/';

  var state = { files: [], pages: [], seq: 1, busy: false, thumbs: 0 };
  var thumbRunning = false;
  var pdfJsPromise = null;
  var toastTimer = null;

  /* ---------- small helpers ---------- */

  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    var kb = n / 1024;
    if (kb < 1024) return (kb < 100 ? kb.toFixed(1) : Math.round(kb)) + ' KB';
    var mb = kb / 1024;
    if (mb < 1024) return (mb < 100 ? mb.toFixed(1) : Math.round(mb)) + ' MB';
    return (mb / 1024).toFixed(2) + ' GB';
  }

  function savingsPct(before, after) {
    if (!before || before <= 0) return 0;
    return Math.round((1 - after / before) * 100);
  }

  function decodeName(obj) {
    if (obj === undefined || obj === null) return '';
    try {
      if (typeof obj.decodeText === 'function') return obj.decodeText();
    } catch (e) { /* ignore */ }
    var s = String(obj);
    return s.charAt(0) === '/' ? s.slice(1) : s;
  }

  function filterName(f) {
    if (f === undefined || f === null) return '';
    if (typeof f.asArray === 'function') {
      var arr = f.asArray();
      return arr.length ? decodeName(arr[0]) : '';
    }
    return decodeName(f);
  }

  function numOf(o) {
    if (o === undefined || o === null) return 0;
    if (typeof o.asNumber === 'function') return o.asNumber();
    var n = Number(o);
    return isFinite(n) ? n : 0;
  }

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  function toggleTheme() {
    var next = htmlEl.dataset.theme === 'dark' ? 'light' : 'dark';
    htmlEl.dataset.theme = next;
    try { localStorage.setItem('web-tools:theme', next); } catch (e) { /* ignore */ }
  }

  /* ---------- state & rendering ---------- */

  function findPage(id) {
    for (var i = 0; i < state.pages.length; i++) if (state.pages[i].id === id) return state.pages[i];
    return null;
  }
  function findFile(id) {
    for (var i = 0; i < state.files.length; i++) if (state.files[i].id === id) return state.files[i];
    return null;
  }
  function findPageInFile(fileId, index) {
    for (var i = 0; i < state.pages.length; i++) {
      var p = state.pages[i];
      if (p.fileId === fileId && p.index === index) return p;
    }
    return null;
  }

  function totalBefore() {
    var t = 0;
    for (var i = 0; i < state.files.length; i++) t += state.files[i].size || 0;
    return t;
  }

  function keptCount() {
    var k = 0;
    for (var i = 0; i < state.pages.length; i++) if (!state.pages[i].deleted) k++;
    return k;
  }

  function renderFiles() {
    var ul = $('file-list');
    if (!ul) return;
    ul.textContent = '';
    for (var i = 0; i < state.files.length; i++) {
      (function (f, idx) {
        var li = document.createElement('li');
        li.className = 'file-item';
        li.setAttribute('data-fid', String(f.id));
        var meta = document.createElement('div');
        meta.className = 'file-meta';
        var nm = document.createElement('strong');
        nm.className = 'file-name';
        nm.textContent = f.name;
        nm.title = f.name;
        var sub = document.createElement('span');
        sub.className = 'file-sub';
        sub.textContent = formatBytes(f.size) + ' · ' + f.pageCount + ' ' + T.pagesUnit;
        meta.appendChild(nm);
        meta.appendChild(sub);
        var acts = document.createElement('div');
        acts.className = 'file-actions';
        acts.appendChild(iconBtn('up', '↑', T.up, idx === 0));
        acts.appendChild(iconBtn('down', '↓', T.down, idx === state.files.length - 1));
        acts.appendChild(iconBtn('remove', '✕', T.remove, false, 'is-danger'));
        li.appendChild(meta);
        li.appendChild(acts);
        ul.appendChild(li);
      })(state.files[i], i);
    }
  }

  function iconBtn(act, glyph, label, disabled, extraCls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn' + (extraCls ? ' ' + extraCls : '');
    b.setAttribute('data-act', act);
    b.setAttribute('aria-label', label);
    b.title = label;
    if (disabled) b.disabled = true;
    b.textContent = glyph;
    return b;
  }

  function renderPages() {
    var grid = $('page-grid');
    if (!grid) return;
    grid.textContent = '';
    for (var i = 0; i < state.pages.length; i++) {
      var p = state.pages[i];
      var f = findFile(p.fileId);
      var tile = document.createElement('div');
      tile.className = 'page-tile' + (p.deleted ? ' is-deleted' : '');
      tile.setAttribute('data-pid', String(p.id));
      tile.setAttribute('data-rot', String(p.rotate || 0));

      var head = document.createElement('div');
      head.className = 'page-tile-head';
      var num = document.createElement('span');
      num.className = 'page-num';
      num.textContent = 'p.' + (p.index + 1);
      if (f) num.title = f.name + ' · p.' + (p.index + 1);
      head.appendChild(num);
      if (p.rotate) {
        var tag = document.createElement('span');
        tag.className = 'page-rot-tag';
        tag.textContent = '+' + p.rotate + '°';
        head.appendChild(tag);
      }
      tile.appendChild(head);

      var thumb = document.createElement('div');
      thumb.className = 'page-thumb';
      if (p.thumb) {
        var img = document.createElement('img');
        img.src = p.thumb;
        img.alt = '';
        thumb.appendChild(img);
      } else {
        var ph = document.createElement('span');
        ph.textContent = 'p.' + (p.index + 1);
        thumb.appendChild(ph);
      }
      var badge = document.createElement('span');
      badge.className = 'page-del-badge';
      badge.textContent = T.delBadge;
      thumb.appendChild(badge);
      tile.appendChild(thumb);

      var acts = document.createElement('div');
      acts.className = 'page-actions';
      if (p.deleted) {
        acts.appendChild(iconBtn('undel', '↩', T.undel, false));
      } else {
        acts.appendChild(iconBtn('rotl', '↺', T.rotL, false));
        acts.appendChild(iconBtn('rotr', '↻', T.rotR, false));
        acts.appendChild(iconBtn('del', '✕', T.del, false, 'is-danger'));
      }
      tile.appendChild(acts);
      grid.appendChild(tile);
    }
  }

  function updateSummary() {
    var card = $('files-card');
    if (card) card.hidden = state.files.length === 0;
    var sum = $('files-summary');
    if (sum) sum.textContent = state.files.length ? T.summary(state.files.length, state.pages.length, keptCount()) : '';
    var btn = $('btn-build');
    if (btn) {
      btn.disabled = state.busy || keptCount() === 0;
      btn.textContent = state.busy ? T.busy : T.build;
    }
    var clear = $('btn-clear');
    if (clear) clear.disabled = state.busy || state.files.length === 0;
    var note = $('thumbs-note');
    if (note) note.textContent = state.files.length ? T.rotateNote : '';
    if (state.files.length === 0) {
      var rs = $('result-stats');
      if (rs) rs.hidden = true;
      var st = $('build-status');
      if (st) st.textContent = '';
    }
  }

  function renderAll() {
    renderFiles();
    renderPages();
    updateSummary();
  }

  /* ---------- loading PDFs ---------- */

  function addPdfBytes(name, bytes, size) {
    var L = window.PDFLib;
    if (!L) return Promise.reject(new Error('NO_LIB'));
    return L.PDFDocument.load(bytes, { updateMetadata: false }).then(function (doc) {
      var count = doc.getPageCount();
      if (!count) throw new Error('READ');
      var id = state.seq++;
      var f = { id: id, name: name, size: size || bytes.length, pageCount: count, doc: doc, buf: bytes, thumbsDone: false };
      state.files.push(f);
      for (var i = 0; i < count; i++) {
        state.pages.push({ id: state.seq++, fileId: id, index: i, rotate: 0, deleted: false, thumb: null });
      }
      return f;
    }, function (e) {
      if (e && (e.name === 'EncryptedPDFError' || /encrypt/i.test(String(e && e.message || '')))) throw new Error('ENCRYPTED');
      throw new Error('READ');
    });
  }

  function handleFiles(fileList) {
    var arr = Array.prototype.slice.call(fileList || []);
    if (!arr.length) return Promise.resolve();
    var st = $('build-status');
    if (st) st.textContent = T.loading;
    var chain = Promise.resolve();
    arr.forEach(function (file) {
      chain = chain.then(function () {
        if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') {
          toast(T.errType + (file.name || ''));
          return null;
        }
        if (file.size > 100 * 1024 * 1024) toast(T.sizeWarn + file.name);
        return file.arrayBuffer().then(function (buf) {
          return addPdfBytes(file.name, buf, file.size);
        }).catch(function (e) {
          if (e && e.message === 'NO_LIB') toast(T.errLib);
          else if (e && e.message === 'ENCRYPTED') toast(T.errEncrypted + file.name);
          else toast(T.errRead + file.name);
        });
      });
    });
    return chain.then(function () {
      var st2 = $('build-status');
      if (st2) st2.textContent = '';
      renderAll();
      scheduleThumbs();
    });
  }

  /* ---------- thumbnails via pdf.js (lazy) ---------- */

  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsPromise) return pdfJsPromise;
    pdfJsPromise = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = vendorBase + 'pdfjs/pdf.min.js';
      s.onload = function () {
        try {
          if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = vendorBase + 'pdfjs/pdf.worker.min.js';
          }
        } catch (e) { /* ignore */ }
        resolve(window.pdfjsLib || null);
      };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
    return pdfJsPromise;
  }

  function applyThumb(p) {
    var grid = $('page-grid');
    if (!grid) return;
    var tile = grid.querySelector('[data-pid="' + p.id + '"] .page-thumb');
    if (!tile) return;
    tile.textContent = '';
    var img = document.createElement('img');
    img.src = p.thumb;
    img.alt = '';
    tile.appendChild(img);
    var badge = document.createElement('span');
    badge.className = 'page-del-badge';
    badge.textContent = T.delBadge;
    tile.appendChild(badge);
  }

  function scheduleThumbs() {
    if (thumbRunning) return;
    if (typeof window.pdfjsLib === 'undefined' && typeof document.createElement('canvas').getContext !== 'function') return;
    thumbRunning = true;
    var note = $('thumbs-note');
    ensurePdfJs().then(function (L) {
      if (!L) {
        if (note && state.files.length) note.textContent = T.thumbOff;
        thumbRunning = false;
        return;
      }
      var fi = 0;
      function nextFile() {
        while (fi < state.files.length && state.files[fi].thumbsDone) fi++;
        if (fi >= state.files.length) {
          thumbRunning = false;
          for (var z = 0; z < state.files.length; z++) {
            if (!state.files[z].thumbsDone) { scheduleThumbs(); break; }
          }
          return;
        }
        var f = state.files[fi];
        f.thumbsDone = true;
        var task;
        try { task = L.getDocument({ data: f.buf.slice(0) }); } catch (e) { fi++; nextFile(); return; }
        task.promise.then(function (pdf) {
          var i = 0;
          function nextPage() {
            if (i >= f.pageCount) { try { pdf.destroy(); } catch (e) { /* ignore */ } fi++; nextFile(); return; }
            if (state.thumbs >= MAX_THUMBS) {
              if (note) note.textContent = T.thumbCap;
              try { pdf.destroy(); } catch (e) { /* ignore */ }
              thumbRunning = false;
              return;
            }
            var pg = findPageInFile(f.id, i);
            i++;
            if (!pg) { nextPage(); return; }
            pdf.getPage(pg.index + 1).then(function (page) {
              var vp1 = page.getViewport({ scale: 1 });
              var scale = Math.min(2, 176 / vp1.width);
              var vp = page.getViewport({ scale: scale });
              var cv = document.createElement('canvas');
              cv.width = Math.max(1, Math.round(vp.width));
              cv.height = Math.max(1, Math.round(vp.height));
              var cx = cv.getContext('2d');
              if (!cx) { nextPage(); return; }
              return page.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
                try {
                  pg.thumb = cv.toDataURL('image/jpeg', 0.72);
                  state.thumbs++;
                  applyThumb(pg);
                } catch (e) { /* ignore */ }
                nextPage();
              });
            }).catch(function () { nextPage(); });
          }
          nextPage();
        }, function () { fi++; nextFile(); });
      }
      nextFile();
    }, function () {
      if (note && state.files.length) note.textContent = T.thumbOff;
      thumbRunning = false;
    });
  }

  /* ---------- page / file actions ---------- */

  function rotatePage(id, delta) {
    var p = findPage(id);
    if (!p || p.deleted) return;
    p.rotate = ((p.rotate || 0) + delta + 360) % 360;
    renderPages();
  }

  function toggleDelete(id) {
    var p = findPage(id);
    if (!p) return;
    p.deleted = !p.deleted;
    renderPages();
    updateSummary();
    toast(p.deleted ? T.deletedToast : T.restored);
  }

  function moveFile(fid, delta) {
    var idx = -1;
    for (var i = 0; i < state.files.length; i++) if (state.files[i].id === fid) idx = i;
    if (idx < 0) return;
    var to = idx + delta;
    if (to < 0 || to >= state.files.length) return;
    var tmp = state.files[idx];
    state.files[idx] = state.files[to];
    state.files[to] = tmp;
    /* reorder pages to follow file order, keeping each file's internal order */
    var order = {};
    state.files.forEach(function (f, k) { order[f.id] = k; });
    state.pages.sort(function (a, b) {
      if (a.fileId === b.fileId) return a.index - b.index;
      return order[a.fileId] - order[b.fileId];
    });
    renderAll();
  }

  function removeFile(fid) {
    state.files = state.files.filter(function (f) { return f.id !== fid; });
    state.pages = state.pages.filter(function (p) { return p.fileId !== fid; });
    renderAll();
  }

  function clearAll() {
    state.files = [];
    state.pages = [];
    state.thumbs = 0;
    state.seq = 1;
    thumbRunning = false;
    var fi = $('file-input');
    if (fi) fi.value = '';
    renderAll();
    toast(T.cleared);
  }

  /* ---------- merge / build ---------- */

  function readOptions() {
    var repack = $('opt-repack');
    var recompress = $('opt-recompress');
    var quality = $('opt-quality');
    var maxdim = $('opt-maxdim');
    return {
      repack: repack ? !!repack.checked : true,
      recompress: recompress ? !!recompress.checked : true,
      quality: quality ? Math.max(0.3, Math.min(0.95, Number(quality.value) / 100)) : 0.7,
      maxDim: maxdim ? Number(maxdim.value) || 0 : 0
    };
  }

  /* Assemble the pages in their current order (skipping deleted ones), applying extra rotation.
     Pure pdf-lib work — no DOM — so it can be unit-tested in Node. */
  function buildOutput(L, files, pages, opts) {
    var out = L.PDFDocument.create();
    return out.then(function (doc) {
      var byId = {};
      files.forEach(function (f) { byId[f.id] = f; });
      var i = 0;
      var kept = 0;
      function step() {
        while (i < pages.length && pages[i].deleted) i++;
        if (i >= pages.length) {
          return Promise.resolve({ doc: doc, kept: kept });
        }
        var fid = pages[i].fileId;
        var run = [];
        while (i < pages.length && pages[i].fileId === fid && !pages[i].deleted) { run.push(pages[i]); i++; }
        var src = byId[fid].doc;
        return doc.copyPages(src, run.map(function (p) { return p.index; })).then(function (copied) {
          for (var k = 0; k < copied.length; k++) {
            var pg = run[k];
            var cp = copied[k];
            if (pg.rotate) {
              var cur = (cp.getRotation().angle || 0);
              var next = ((cur + pg.rotate) % 360 + 360) % 360;
              cp.setRotation(L.degrees(next));
            }
            doc.addPage(cp);
            kept++;
          }
          return step();
        });
      }
      return step();
    });
  }

  /* Find JPEG (DCTDecode) image XObjects and let `reencode` replace each with a smaller JPEG.
     Anything unusual (SMask, masks, other filters or colour spaces) is left untouched. */
  function recompressImages(L, pdfDoc, opts, reencode) {
    var ctx = pdfDoc.context;
    var PN = function (n) { return L.PDFName.of(n); };
    var items = [];
    var pairs = ctx.enumerateIndirectObjects();
    for (var i = 0; i < pairs.length; i++) {
      var ref = pairs[i][0];
      var obj = pairs[i][1];
      if (!(obj instanceof L.PDFRawStream)) continue;
      var dict = obj.dict;
      if (decodeName(dict.get(PN('Subtype'))) !== 'Image') continue;
      if (dict.get(PN('SMask')) || dict.get(PN('Mask')) || dict.get(PN('ImageMask'))) continue;
      if (filterName(dict.get(PN('Filter'))) !== 'DCTDecode') continue;
      var cs = decodeName(dict.get(PN('ColorSpace')));
      if (cs && cs !== 'DeviceRGB' && cs !== 'DeviceGray') continue;
      var w = numOf(dict.get(PN('Width')));
      var h = numOf(dict.get(PN('Height')));
      if (!w || !h || w * h > 40000000) continue;
      if (!obj.contents || obj.contents.length < 12000) continue;
      items.push({ ref: ref, stream: obj, w: w, h: h, len: obj.contents.length });
    }
    var stats = { found: items.length, replaced: 0, skipped: 0, saved: 0 };
    var chain = Promise.resolve();
    items.forEach(function (it) {
      chain = chain.then(function () {
        return Promise.resolve(reencode(it.stream.contents, { width: it.w, height: it.h, quality: opts.quality, maxDim: opts.maxDim })).then(function (r) {
          if (!r || !r.bytes || !r.bytes.length) { stats.skipped++; return; }
          if (r.bytes.length >= it.len * 0.97) { stats.skipped++; return; }
          var d2 = it.stream.dict.clone();
          d2.set(PN('Width'), L.PDFNumber.of(r.width));
          d2.set(PN('Height'), L.PDFNumber.of(r.height));
          d2.set(PN('BitsPerComponent'), L.PDFNumber.of(8));
          d2.set(PN('ColorSpace'), PN('DeviceRGB'));
          d2.set(PN('Filter'), PN('DCTDecode'));
          d2.delete(PN('DecodeParms'));
          d2.delete(PN('Decode'));
          d2.set(PN('Length'), L.PDFNumber.of(r.bytes.length));
          ctx.assign(it.ref, L.PDFRawStream.of(d2, r.bytes));
          stats.replaced++;
          stats.saved += it.len - r.bytes.length;
        }).catch(function () { stats.skipped++; });
      });
    });
    return chain.then(function () { return stats; });
  }

  /* Browser-only: decode a JPEG byte array with createImageBitmap, resize and re-encode via canvas. */
  function reencodeJpeg(bytes, o) {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return Promise.resolve(null);
    var blob = new Blob([bytes], { type: 'image/jpeg' });
    return createImageBitmap(blob).then(function (bmp) {
      var w = bmp.width, h = bmp.height;
      if (!w || !h || w * h > 32000000) { if (bmp.close) bmp.close(); return null; }
      var scale = 1;
      if (o.maxDim && Math.max(w, h) > o.maxDim) scale = o.maxDim / Math.max(w, h);
      var tw = Math.max(1, Math.round(w * scale));
      var th = Math.max(1, Math.round(h * scale));
      var cv = document.createElement('canvas');
      cv.width = tw;
      cv.height = th;
      var cx = cv.getContext('2d');
      if (!cx) { if (bmp.close) bmp.close(); return null; }
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, tw, th);
      cx.imageSmoothingEnabled = true;
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(bmp, 0, 0, tw, th);
      if (bmp.close) bmp.close();
      return new Promise(function (resolve) {
        cv.toBlob(function (out) {
          if (!out) { resolve(null); return; }
          out.arrayBuffer().then(function (ab) {
            resolve({ bytes: new Uint8Array(ab), width: tw, height: th });
          });
        }, 'image/jpeg', o.quality);
      });
    }).catch(function () { return null; });
  }

  function canReencode() {
    return typeof createImageBitmap === 'function' && typeof document !== 'undefined';
  }

  function buildToBytes() {
    var L = window.PDFLib;
    if (!L) return Promise.reject(new Error('NO_LIB'));
    var opts = readOptions();
    var status = $('build-status');
    if (status) status.textContent = T.merging;
    return buildOutput(L, state.files, state.pages, opts).then(function (res) {
      if (!res.kept) throw new Error('NO_PAGES');
      var p = Promise.resolve(null);
      if (opts.recompress && canReencode()) {
        if (status) status.textContent = T.recompressing;
        p = recompressImages(L, res.doc, opts, reencodeJpeg);
      }
      return p.then(function (stats) {
        return res.doc.save({ useObjectStreams: opts.repack, addDefaultPage: false, objectsPerTick: 100 }).then(function (bytes) {
          return { bytes: bytes, pageCount: res.kept, imageStats: stats };
        });
      });
    });
  }

  function outFileName() {
    for (var i = 0; i < state.pages.length; i++) {
      if (state.pages[i].deleted) continue;
      var f = findFile(state.pages[i].fileId);
      if (f) {
        var base = String(f.name).replace(/\.pdf$/i, '');
        base = base.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'document';
        return base + '-merged.pdf';
      }
    }
    return 'merged.pdf';
  }

  function downloadBytes(bytes, filename) {
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 5000);
  }

  function showStats(before, after, res) {
    var box = $('result-stats');
    if (!box) return;
    var pct = savingsPct(before, after);
    var sb = $('rs-before'), sa = $('rs-after'), ss = $('rs-saved'), boxSaved = $('rs-box-saved');
    if (sb) sb.textContent = formatBytes(before);
    if (sa) sa.textContent = formatBytes(after);
    if (ss) ss.textContent = (pct >= 0 ? '−' + pct : '+' + Math.abs(pct)) + '%';
    if (boxSaved) boxSaved.classList.toggle('is-good', pct > 0);
    box.hidden = false;
    var status = $('build-status');
    if (status) {
      var msg = T.done + (res && res.imageStats ? ' ' + (res.imageStats.found ? T.imgStat(res.imageStats.replaced, res.imageStats.found) : T.imgNone) : '');
      status.textContent = msg;
    }
  }

  function setBusy(b) {
    state.busy = b;
    var prog = $('progress');
    if (prog) {
      prog.hidden = !b;
      prog.classList.toggle('is-indeterminate', b);
    }
    updateSummary();
  }

  function onBuild() {
    if (state.busy) return Promise.resolve(null);
    if (!window.PDFLib) { toast(T.errLib); return Promise.resolve(null); }
    if (keptCount() === 0) { toast(T.noPages); return Promise.resolve(null); }
    setBusy(true);
    var before = totalBefore();
    return buildToBytes().then(function (res) {
      var after = res.bytes.length;
      var name = outFileName();
      downloadBytes(res.bytes, name);
      showStats(before, after, res);
      toast(T.done);
      setBusy(false);
      return res;
    }).catch(function (e) {
      setBusy(false);
      var status = $('build-status');
      if (e && e.message === 'NO_PAGES') { toast(T.noPages); if (status) status.textContent = T.noPages; }
      else if (e && e.message === 'NO_LIB') { toast(T.errLib); }
      else { toast(T.fail); if (status) status.textContent = T.fail; }
      return null;
    });
  }

  /* ---------- wiring ---------- */

  function bind() {
    var dz = $('dropzone');
    var input = $('file-input');
    if (dz && input) {
      dz.addEventListener('click', function () { input.click(); });
      dz.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
      });
      input.addEventListener('change', function () {
        var files = input.files;
        handleFiles(files).then(function () { input.value = ''; });
      });
      ['dragenter', 'dragover'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('is-over'); });
      });
      ['dragleave', 'dragend'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('is-over'); });
      });
      dz.addEventListener('drop', function (e) {
        e.preventDefault();
        dz.classList.remove('is-over');
        if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
      });
    }
    var fl = $('file-list');
    if (fl) {
      fl.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
        if (!b) return;
        var li = b.closest('.file-item');
        if (!li) return;
        var fid = Number(li.getAttribute('data-fid'));
        var act = b.getAttribute('data-act');
        if (act === 'up') moveFile(fid, -1);
        else if (act === 'down') moveFile(fid, 1);
        else if (act === 'remove') removeFile(fid);
      });
    }
    var pg = $('page-grid');
    if (pg) {
      pg.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
        if (!b) return;
        var tile = b.closest('.page-tile');
        if (!tile) return;
        var pid = Number(tile.getAttribute('data-pid'));
        var act = b.getAttribute('data-act');
        if (act === 'rotl') rotatePage(pid, -90);
        else if (act === 'rotr') rotatePage(pid, 90);
        else if (act === 'del' || act === 'undel') toggleDelete(pid);
      });
    }
    var clear = $('btn-clear');
    if (clear) clear.addEventListener('click', clearAll);
    var build = $('btn-build');
    if (build) build.addEventListener('click', function () { onBuild(); });
    var rec = $('opt-recompress');
    if (rec) {
      rec.addEventListener('change', function () {
        var sub = $('opt-sub');
        if (sub) sub.classList.toggle('is-disabled', !rec.checked);
      });
    }
    var q = $('opt-quality');
    if (q) {
      q.addEventListener('input', function () {
        var out = $('opt-quality-out');
        if (out) out.textContent = q.value + '%';
      });
    }
    var th = $('btn-theme');
    if (th) th.addEventListener('click', toggleTheme);
  }

  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    var out = $('opt-quality-out');
    var q = $('opt-quality');
    if (out && q) out.textContent = q.value + '%';
    var sub = $('opt-sub');
    var rec = $('opt-recompress');
    if (sub && rec) sub.classList.toggle('is-disabled', !rec.checked);
    updateSummary();
    bind();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* read-only / test hook */
  window.__pdfTool = {
    T: T,
    state: function () { return state; },
    formatBytes: formatBytes,
    savingsPct: savingsPct,
    decodeName: decodeName,
    filterName: filterName,
    buildOutput: buildOutput,
    recompressImages: recompressImages,
    reencodeJpeg: reencodeJpeg,
    addPdfBytes: addPdfBytes,
    handleFiles: handleFiles,
    rotatePage: rotatePage,
    toggleDelete: toggleDelete,
    moveFile: moveFile,
    removeFile: removeFile,
    clearAll: clearAll,
    readOptions: readOptions,
    outFileName: outFileName,
    buildToBytes: buildToBytes,
    onBuild: onBuild,
    renderAll: renderAll
  };
})();
