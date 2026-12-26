/* Image Compressor · Resize · Convert (JPG / WebP / PNG) — shared logic (KO / EN / JA)
   100% browser-side with the Canvas API (createImageBitmap + canvas.toBlob).
   No vendor library, no upload: your photos never leave this device.

   When an image is re-encoded, EXIF metadata (including GPS location) is dropped and the
   orientation tag is already applied, so rotated phone photos stay upright. */
(function () {
  'use strict';

  var htmlEl = document.documentElement;
  var raw = (htmlEl.lang || 'ko').toLowerCase();
  var MODE = raw.indexOf('ja') === 0 ? 'ja' : (raw.indexOf('en') === 0 ? 'en' : 'ko');

  var T = {
    ko: {
      suffix: '-압축',
      loading: '이미지를 불러오는 중…',
      errType: '이미지 파일이 아닙니다: ',
      errDecode: '이미지를 열 수 없습니다(HEIC·RAW 등은 브라우저가 지원해야 합니다): ',
      errEncode: '이 브라우저에서는 이 형식으로 저장할 수 없습니다. JPG로 다시 시도해 주세요.',
      errNoCanvas: '이 브라우저에서는 Canvas 압축을 사용할 수 없습니다.',
      pending: '압축 중…',
      keepOrig: '원본이 더 작아 그대로 유지',
      up: '원본보다 큼',
      same: '원본과 동일',
      dl: '다운로드',
      rm: '목록에서 빼기',
      done: '완료',
      summaryIdle: '이미지를 추가하면 브라우저 안에서 바로 압축이 시작됩니다.',
      summary: function (n, done, total) { return n + '개 이미지 · ' + done + '/' + n + ' 완료' + (done ? ' · 원본 ' + total.before + ' → 결과 ' + total.after : ''); },
      before: '원본 합계',
      after: '결과 합계',
      saved: '절감',
      savedAll: '모두 저장',
      blobsReady: '저장할 이미지가 없습니다.',
      allDone: '모든 이미지를 저장했습니다(브라우저가 여러 파일 다운로드를 묻는 경우 허용해 주세요).',
      cleared: '모두 지웠습니다.',
      sizeWarn: '큰 이미지입니다(30MB 초과). 처리에 시간이 걸릴 수 있습니다: ',
      webpOff: '이 브라우저는 WebP 저장을 지원하지 않아 JPG로 저장합니다.',
      noPngQuality: 'PNG는 무손실이라 품질 슬라이더가 적용되지 않습니다. 용량을 줄이려면 WebP·JPG를 선택하세요.',
      reset: '초기화'
    },
    en: {
      suffix: '-compressed',
      loading: 'Loading images…',
      errType: 'Not an image file: ',
      errDecode: 'Could not open this image (HEIC/RAW needs browser support): ',
      errEncode: 'This browser cannot save that format. Try JPG instead.',
      errNoCanvas: 'Canvas compression is not available in this browser.',
      pending: 'Compressing…',
      keepOrig: 'Original kept (it was smaller)',
      up: 'Bigger than original',
      same: 'Same size',
      dl: 'Download',
      rm: 'Remove from list',
      done: 'Done',
      summaryIdle: 'Add images and compression starts right here in your browser.',
      summary: function (n, done, total) { return n + (n === 1 ? ' image' : ' images') + ' · ' + done + '/' + n + ' done' + (done ? ' · ' + total.before + ' → ' + total.after : ''); },
      before: 'Original total',
      after: 'Output total',
      saved: 'Saved',
      savedAll: 'Download all',
      blobsReady: 'There is nothing to download yet.',
      allDone: 'All images downloaded (allow multiple downloads if your browser asks).',
      cleared: 'Everything cleared.',
      sizeWarn: 'Large image (over 30MB). Processing may take a while: ',
      webpOff: 'This browser cannot save WebP, so JPG will be used.',
      noPngQuality: 'PNG is lossless, so the quality slider does not apply. Choose WebP or JPG to shrink the file.',
      reset: 'Reset'
    },
    ja: {
      suffix: '-圧縮',
      loading: '画像を読み込み中…',
      errType: '画像ファイルではありません: ',
      errDecode: '画像を開けません（HEIC・RAW などはブラウザの対応が必要）: ',
      errEncode: 'このブラウザではその形式で保存できません。JPG でお試しください。',
      errNoCanvas: 'このブラウザでは Canvas 圧縮を利用できません。',
      pending: '圧縮中…',
      keepOrig: '元のほうが小さいためそのまま',
      up: '元より大きい',
      same: '元と同じ',
      dl: 'ダウンロード',
      rm: 'リストから外す',
      done: '完了',
      summaryIdle: '画像を追加するとブラウザ内ですぐに圧縮が始まります。',
      summary: function (n, done, total) { return n + '枚 · ' + done + '/' + n + ' 完了' + (done ? ' · 元 ' + total.before + ' → 結果 ' + total.after : ''); },
      before: '元の合計',
      after: '結果の合計',
      saved: '削減',
      savedAll: 'すべて保存',
      blobsReady: '保存できる画像がありません。',
      allDone: 'すべての画像を保存しました（複数ファイルのダウンロードを許可してください）。',
      cleared: 'すべて消去しました。',
      sizeWarn: '大きい画像です（30MB 超）。処理に時間がかかる場合があります: ',
      webpOff: 'このブラウザは WebP 保存に対応していないため JPG で保存します。',
      noPngQuality: 'PNG は可逆圧縮なので画質スライダーは効きません。小さくするには WebP・JPG を選んでください。',
      reset: 'リセット'
    }
  }[MODE];

  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  var ACCEPT_RE = /^image\//i;

  var state = { items: [], seq: 1, gen: 0 };
  var queue = [];
  var pumping = false;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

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

  /* ---------- pure helpers (unit-tested in Node) ---------- */

  function fitDimensions(w, h, maxDim) {
    w = Math.max(1, Math.round(Number(w) || 1));
    h = Math.max(1, Math.round(Number(h) || 1));
    if (!maxDim || (w <= maxDim && h <= maxDim)) return { w: w, h: h, scaled: false };
    var scale = maxDim / Math.max(w, h);
    return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)), scaled: true };
  }

  function autoMime(srcType) {
    var t = String(srcType || '').toLowerCase();
    if (t === 'image/png') return 'image/png';
    if (t === 'image/webp') return 'image/webp';
    if (t === 'image/gif') return 'image/png';
    return 'image/jpeg';
  }

  function pickMime(format, srcType) {
    if (format === 'jpeg' || format === 'jpg') return 'image/jpeg';
    if (format === 'webp') return 'image/webp';
    if (format === 'png') return 'image/png';
    return autoMime(srcType);
  }

  function outputName(name, mime, suffix) {
    var base = String(name || 'image').replace(/\.[a-z0-9]+$/i, '');
    base = base.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'image';
    return base + (suffix || '') + '.' + (EXT[mime] || 'jpg');
  }

  function supportsMime(m) {
    try {
      var c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      return c.toDataURL(m).indexOf('data:' + m) === 0;
    } catch (e) { return false; }
  }

  /* ---------- toast / theme ---------- */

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

  /* ---------- options ---------- */

  function readOptions() {
    var fmt = $('opt-format');
    var q = $('opt-quality');
    var md = $('opt-maxdim');
    var keep = $('opt-keep');
    return {
      format: fmt ? fmt.value : 'auto',
      quality: q ? Math.max(0.1, Math.min(1, Number(q.value) / 100)) : 0.8,
      maxDim: md ? Number(md.value) || 0 : 0,
      keepOriginal: keep ? !!keep.checked : true
    };
  }

  /* ---------- decoding / encoding ---------- */

  function decodeFile(file) {
    if (typeof createImageBitmap === 'function') {
      var opts = { imageOrientation: 'from-image' };
      return createImageBitmap(file, opts).catch(function () {
        return createImageBitmap(file);
      }).then(function (bmp) {
        return { source: bmp, width: bmp.width, height: bmp.height, release: function () { if (bmp.close) bmp.close(); } };
      }).catch(function () { return decodeWithImg(file); });
    }
    return decodeWithImg(file);
  }

  function decodeWithImg(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({
          source: img, width: img.naturalWidth, height: img.naturalHeight,
          release: function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
        });
      };
      img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } reject(new Error('DECODE')); };
      img.src = url;
    });
  }

  /* Encode one image item with the given options. Returns { blob, mime, w, h, srcW, srcH }. */
  function encodeItem(item, opts) {
    return decodeFile(item.file).then(function (img) {
      var srcW = img.width, srcH = img.height;
      var mime = pickMime(opts.format, item.srcType);
      var dim = fitDimensions(srcW, srcH, opts.maxDim);
      var blobP;
      try {
        var cv = document.createElement('canvas');
        cv.width = dim.w;
        cv.height = dim.h;
        var cx = cv.getContext('2d');
        if (!cx || typeof cv.toBlob !== 'function') throw new Error('ENCODE');
        if (mime === 'image/jpeg') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, dim.w, dim.h); }
        cx.imageSmoothingEnabled = true;
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(img.source, 0, 0, dim.w, dim.h);
        var q = mime === 'image/png' ? undefined : opts.quality;
        blobP = new Promise(function (resolve, reject) {
          try {
            cv.toBlob(function (blob) {
              if (!blob) { reject(new Error('ENCODE')); return; }
              resolve(blob);
            }, mime, q);
          } catch (e) { reject(new Error('ENCODE')); }
        });
      } catch (e) {
        if (img.release) img.release();
        return Promise.reject(e);
      }
      return blobP.then(function (blob) {
        if (img.release) img.release();
        return { blob: blob, mime: mime, w: dim.w, h: dim.h, srcW: srcW, srcH: srcH };
      }, function (e) {
        if (img.release) img.release();
        throw e;
      });
    });
  }

  /* Decide the final download (keep the original when the re-encode did not get smaller). */
  function finalizeItem(item, enc, opts) {
    var keepOriginal = opts.keepOriginal && enc.blob.size >= item.size;
    item.srcW = enc.srcW;
    item.srcH = enc.srcH;
    if (keepOriginal) {
      item.outBlob = item.file;
      item.outSize = item.size;
      item.outName = item.name;
      item.outMime = item.srcType || enc.mime;
      item.outW = enc.srcW;
      item.outH = enc.srcH;
      item.keptOriginal = true;
      item.outFormat = (EXT[item.outMime] || 'src').toUpperCase();
    } else {
      if (enc.blob.type && enc.blob.type !== enc.mime) throw new Error('ENCODE');
      item.outBlob = enc.blob;
      item.outSize = enc.blob.size;
      item.outMime = enc.mime;
      item.outName = outputName(item.name, enc.mime, T.suffix);
      item.outW = enc.w;
      item.outH = enc.h;
      item.keptOriginal = false;
      item.outFormat = (EXT[enc.mime] || 'img').toUpperCase();
    }
    item.outExt = (EXT[item.outMime] || 'jpg');
    item.status = 'done';
    item.error = '';
    return item;
  }

  /* ---------- queue ---------- */

  function enqueue(item, gen) {
    queue.push({ id: item.id, gen: gen });
    pump();
  }

  function pump() {
    if (pumping) return;
    var task = queue.shift();
    if (!task) { updateSummary(); return; }
    var item = null;
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === task.id) item = state.items[i];
    if (!item || task.gen !== state.gen) { pump(); return; }
    pumping = true;
    var opts = readOptions();
    item.status = 'pending';
    encodeItem(item, opts).then(function (enc) {
      if (task.gen !== state.gen) return null;
      try { finalizeItem(item, enc, opts); }
      catch (e) { item.status = 'error'; item.error = (e && e.message) || 'ENCODE'; }
    }, function (e) {
      if (task.gen !== state.gen) return null;
      item.status = 'error';
      item.error = (e && e.message) || 'DECODE';
    }).then(function () {
      pumping = false;
      renderList();
      updateSummary();
      pump();
    });
  }

  function reprocessAll() {
    state.gen++;
    queue = [];
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      it.status = 'pending';
      it.outBlob = null;
    }
    renderList();
    updateSummary();
    for (var j = 0; j < state.items.length; j++) enqueue(state.items[j], state.gen);
  }

  /* ---------- adding files ---------- */

  function addFiles(fileList) {
    var arr = Array.prototype.slice.call(fileList || []);
    if (!arr.length) return Promise.resolve();
    var added = [];
    for (var i = 0; i < arr.length; i++) {
      var file = arr[i];
      if (!ACCEPT_RE.test(file.type || '') && !/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '')) {
        toast(T.errType + (file.name || ''));
        continue;
      }
      if (file.size > 30 * 1024 * 1024) toast(T.sizeWarn + file.name);
      var item = {
        id: state.seq++, file: file, name: file.name || ('image-' + state.seq),
        size: file.size || 0, srcType: file.type || '',
        objUrl: (typeof URL !== 'undefined' && URL.createObjectURL) ? URL.createObjectURL(file) : '',
        srcW: 0, srcH: 0, outBlob: null, outSize: 0, outName: '', outMime: '', outW: 0, outH: 0,
        outFormat: '', outExt: '', keptOriginal: false,
        status: 'pending', error: ''
      };
      state.items.push(item);
      added.push(item);
    }
    if (added.length) {
      renderList();
      updateSummary();
      for (var k = 0; k < added.length; k++) enqueue(added[k], state.gen);
    }
    return Promise.resolve();
  }

  function removeItem(id) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) {
        try { if (state.items[i].objUrl) URL.revokeObjectURL(state.items[i].objUrl); } catch (e) { /* ignore */ }
        state.items.splice(i, 1);
        break;
      }
    }
    renderList();
    updateSummary();
  }

  function clearAll() {
    state.gen++;
    queue = [];
    for (var i = 0; i < state.items.length; i++) {
      try { if (state.items[i].objUrl) URL.revokeObjectURL(state.items[i].objUrl); } catch (e) { /* ignore */ }
    }
    state.items = [];
    var fi = $('file-input');
    if (fi) fi.value = '';
    renderList();
    updateSummary();
    toast(T.cleared);
  }

  /* ---------- rendering ---------- */

  function renderList() {
    var ul = $('img-list');
    if (!ul) return;
    ul.textContent = '';
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      var li = document.createElement('li');
      li.className = 'img-item is-' + (it.status || 'pending');
      li.setAttribute('data-iid', String(it.id));

      var th = document.createElement('div');
      th.className = 'img-thumb';
      if (it.objUrl) {
        var img = document.createElement('img');
        img.src = it.objUrl;
        img.alt = '';
        img.loading = 'lazy';
        th.appendChild(img);
      }
      li.appendChild(th);

      var info = document.createElement('div');
      info.className = 'img-info';
      var nm = document.createElement('strong');
      nm.className = 'img-name';
      nm.textContent = it.name;
      nm.title = it.name;
      info.appendChild(nm);

      var meta = document.createElement('span');
      meta.className = 'img-meta';
      var sizes = document.createElement('span');
      sizes.className = 'img-sizes';

      if (it.status === 'done' && it.outBlob) {
        var dims = (it.srcW && it.srcH ? it.srcW + '×' + it.srcH : '') +
          (it.outW && it.outH && (it.outW !== it.srcW || it.outH !== it.srcH) ? ' → ' + it.outW + '×' + it.outH : '');
        meta.textContent = (dims ? dims + ' · ' : '') + it.outFormat + (it.keptOriginal ? ' · ' + T.keepOrig : ' · ' + T.done);

        var s = document.createElement('s');
        s.textContent = formatBytes(it.size);
        var b = document.createElement('b');
        b.textContent = formatBytes(it.outSize);
        var pct = savingsPct(it.size, it.outSize);
        var badge = document.createElement('em');
        badge.className = 'save-badge' + (pct > 0 ? '' : (pct < 0 ? ' is-up' : ' is-neutral'));
        badge.textContent = pct > 0 ? '−' + pct + '%' : (pct === 0 ? T.same : '+' + Math.abs(pct) + '%');
        sizes.appendChild(s);
        sizes.appendChild(document.createTextNode(' → '));
        sizes.appendChild(b);
        sizes.appendChild(badge);
      } else if (it.status === 'error') {
        meta.textContent = T.errDecode;
      } else {
        meta.textContent = T.pending;
      }
      info.appendChild(meta);
      info.appendChild(sizes);
      li.appendChild(info);

      var acts = document.createElement('div');
      acts.className = 'img-actions';
      if (it.status === 'done' && it.outBlob) {
        var dl = document.createElement('button');
        dl.type = 'button';
        dl.className = 'btn btn-primary btn-sm';
        dl.setAttribute('data-act', 'dl');
        dl.textContent = T.dl;
        acts.appendChild(dl);
      }
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon-btn is-danger';
      rm.setAttribute('data-act', 'rm');
      rm.setAttribute('aria-label', T.rm);
      rm.title = T.rm;
      rm.textContent = '✕';
      acts.appendChild(rm);
      li.appendChild(acts);

      ul.appendChild(li);
    }
  }

  function totals() {
    var before = 0, after = 0, done = 0;
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      before += it.size || 0;
      if (it.status === 'done' && it.outBlob) { after += it.outSize || 0; done++; }
      else after += it.size || 0;
    }
    return { before: before, after: after, done: done };
  }

  function updateSummary() {
    var sum = $('img-summary');
    var box = $('summary-stats');
    var n = state.items.length;
    var t = totals();
    if (sum) {
      sum.textContent = n ? T.summary(n, t.done, { before: formatBytes(t.before), after: formatBytes(t.after) }) : T.summaryIdle;
    }
    if (box) box.hidden = n === 0 || t.done === 0;
    if (n && t.done) {
      var pct = savingsPct(t.before, t.after);
      var sb = $('sb-before'), sa = $('sb-after'), ss = $('sb-saved'), cb = $('sb-box-saved');
      if (sb) sb.textContent = formatBytes(t.before);
      if (sa) sa.textContent = formatBytes(t.after);
      if (ss) ss.textContent = (pct >= 0 ? '−' + pct : '+' + Math.abs(pct)) + '%';
      if (cb) cb.classList.toggle('is-good', pct > 0);
    }
    var all = $('btn-dl-all');
    if (all) all.disabled = t.done === 0;
    var clr = $('btn-clear');
    if (clr) clr.disabled = n === 0;
  }

  function downloadItem(it) {
    if (!it || !it.outBlob) return false;
    var url = URL.createObjectURL(it.outBlob);
    var a = document.createElement('a');
    a.href = url;
    a.download = it.outName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 5000);
    return true;
  }

  function downloadAll() {
    var list = state.items.filter(function (it) { return it.status === 'done' && it.outBlob; });
    if (!list.length) { toast(T.blobsReady); return; }
    list.forEach(function (it, i) {
      setTimeout(function () { downloadItem(it); }, i * 280);
    });
    toast(T.allDone);
  }

  function updateOptsUI() {
    var fmt = $('opt-format');
    var q = $('opt-quality');
    var out = $('opt-quality-out');
    var row = $('quality-row');
    var qh = $('quality-help');
    if (out && q) out.textContent = q.value + '%';
    var explicitPng = fmt && fmt.value === 'png';
    if (row) row.classList.toggle('is-disabled', !!explicitPng);
    if (q) q.disabled = !!explicitPng;
    if (qh && explicitPng) qh.textContent = T.noPngQuality;
    else if (qh) qh.textContent = '';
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
        addFiles(input.files).then(function () { input.value = ''; });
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
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    }
    var ul = $('img-list');
    if (ul) {
      ul.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
        if (!b) return;
        var li = b.closest('.img-item');
        if (!li) return;
        var iid = Number(li.getAttribute('data-iid'));
        var act = b.getAttribute('data-act');
        if (act === 'rm') removeItem(iid);
        else if (act === 'dl') {
          for (var i = 0; i < state.items.length; i++) if (state.items[i].id === iid) downloadItem(state.items[i]);
        }
      });
    }
    var fmt = $('opt-format');
    var q = $('opt-quality');
    var md = $('opt-maxdim');
    var keep = $('opt-keep');
    var timer = null;
    function changed() {
      updateOptsUI();
      clearTimeout(timer);
      timer = setTimeout(function () { if (state.items.length) reprocessAll(); }, 120);
    }
    if (fmt) fmt.addEventListener('change', changed);
    if (md) md.addEventListener('change', changed);
    if (keep) keep.addEventListener('change', changed);
    if (q) {
      q.addEventListener('input', function () {
        updateOptsUI();
        clearTimeout(timer);
        timer = setTimeout(function () { if (state.items.length) reprocessAll(); }, 220);
      });
    }
    var all = $('btn-dl-all');
    if (all) all.addEventListener('click', downloadAll);
    var clr = $('btn-clear');
    if (clr) clr.addEventListener('click', clearAll);
    var th = $('btn-theme');
    if (th) th.addEventListener('click', toggleTheme);
  }

  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    /* WebP encode support check */
    var fmt = $('opt-format');
    if (fmt && !supportsMime('image/webp')) {
      var opt = fmt.querySelector('option[value="webp"]');
      if (opt) { opt.disabled = true; opt.textContent = opt.textContent.replace(/\s*\(.*\)$/, '') + ' —'; }
    }
    updateOptsUI();
    updateSummary();
    bind();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* test hook */
  window.__imgTool = {
    T: T,
    state: function () { return state; },
    formatBytes: formatBytes,
    savingsPct: savingsPct,
    fitDimensions: fitDimensions,
    autoMime: autoMime,
    pickMime: pickMime,
    outputName: outputName,
    readOptions: readOptions,
    addFiles: addFiles,
    enqueue: enqueue,
    reprocessAll: reprocessAll,
    removeItem: removeItem,
    clearAll: clearAll,
    totals: totals,
    finalizeItem: finalizeItem,
    renderList: renderList,
    updateSummary: updateSummary,
    downloadItem: downloadItem,
    supportsMime: supportsMime
  };
})();
