/* Market Chart — lightweight canvas candlestick chart (no dependencies).
   Used for symbols the free TradingView widget cannot display (KRX).
   Supports the 1D / 1W / 1M / 1Y / 5Y / ALL series, wheel & pinch zoom,
   drag pan, crosshair with OHLCV legend, volume pane and light/dark theme. */
(function () {
  'use strict';

  var KST_OFFSET = 9 * 3600; /* seconds */

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function kstParts(t) {
    var d = new Date((t + KST_OFFSET) * 1000);
    return {
      Y: d.getUTCFullYear(),
      M: d.getUTCMonth() + 1,
      D: d.getUTCDate(),
      h: d.getUTCHours(),
      m: d.getUTCMinutes()
    };
  }

  function parseBars(arr) {
    var out = new Array(arr.length);
    for (var i = 0; i < arr.length; i++) {
      var b = arr[i];
      out[i] = { t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] };
    }
    return out;
  }

  function create(canvas, legendEl) {
    var ctx = canvas.getContext('2d');
    var LANG = (document.body.getAttribute('data-lang') || document.documentElement.lang || 'ko').toLowerCase();
    var bars = [];
    var rangeKey = '1Y';
    var view = { i0: 0, i1: 0 };
    var hover = null;
    var drag = null;
    var pointers = {};
    var pinch = null;
    var W = 0, H = 0, dpr = 1;
    var css = {};
    var geom = { plotLeft: 6, plotW: 100, priceTop: 8, priceH: 100, volTop: 120, volH: 20, right: 106 };
    var ro = null;

    function readTheme() {
      var cs = getComputedStyle(document.documentElement);
      function v(name, fb) {
        var val = cs.getPropertyValue(name);
        val = val ? val.trim() : '';
        return val || fb;
      }
      css = {
        text: v('--text', '#0f1a2e'),
        text2: v('--text-2', '#5a6b85'),
        border: v('--border', '#e2e8f2'),
        borderStrong: v('--border-strong', '#cfd9e8'),
        surface: v('--surface', '#ffffff'),
        surface2: v('--surface-2', '#f7f9fd'),
        accent: v('--accent', '#2563eb'),
        up: v('--profit', '#10b981'),
        down: v('--danger', '#dc2626')
      };
    }

    function decimalsFor(maxAbs) {
      if (maxAbs >= 10000) return 0;
      if (maxAbs >= 1) return 2;
      return 4;
    }

    var priceFmt = null;
    var priceFmtDigits = -1;

    function fmtPrice(v, digits) {
      var d = digits === undefined ? priceFmtDigits : digits;
      if (!priceFmt || priceFmtDigits !== d) {
        priceFmtDigits = d;
        try {
          priceFmt = new Intl.NumberFormat(LANG === 'ko' ? 'ko-KR' : (LANG === 'ja' ? 'ja-JP' : 'en-US'), {
            minimumFractionDigits: d, maximumFractionDigits: d
          });
        } catch (e) {
          priceFmt = null;
        }
      }
      if (priceFmt) return priceFmt.format(v);
      return Number(v).toFixed(d);
    }

    var volFmt = null;
    function fmtVol(v) {
      if (!volFmt) {
        try {
          volFmt = new Intl.NumberFormat(LANG === 'ko' ? 'ko-KR' : (LANG === 'ja' ? 'ja-JP' : 'en-US'), {
            notation: 'compact', maximumFractionDigits: 1
          });
        } catch (e) {
          volFmt = null;
        }
      }
      if (volFmt) return volFmt.format(v);
      return String(Math.round(v));
    }

    function fmtTick(t) {
      var p = kstParts(t);
      if (rangeKey === '1D') return pad2(p.h) + ':' + pad2(p.m);
      if (rangeKey === '1W') return pad2(p.M) + '.' + pad2(p.D) + ' ' + pad2(p.h) + ':' + pad2(p.m);
      if (rangeKey === '1M') return pad2(p.M) + '.' + pad2(p.D);
      if (rangeKey === '1Y' || rangeKey === '5Y') return p.Y + '.' + pad2(p.M);
      return p.Y + '.' + pad2(p.M);
    }

    function fmtDate(t) {
      var p = kstParts(t);
      var s = p.Y + '.' + pad2(p.M) + '.' + pad2(p.D);
      if (rangeKey === '1D' || rangeKey === '1W') s += ' ' + pad2(p.h) + ':' + pad2(p.m);
      return s;
    }

    function measure() {
      var parent = canvas.parentElement;
      var rect = parent.getBoundingClientRect();
      var nw = Math.max(120, Math.round(rect.width));
      var nh = Math.max(120, Math.round(rect.height));
      dpr = window.devicePixelRatio || 1;
      if (nw !== W || nh !== H || canvas.width !== Math.round(nw * dpr)) {
        W = nw; H = nh;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
      }
      var rightPad = 70;
      var leftPad = 6;
      var topPad = 10;
      var bottomPad = 24;
      var plotW = Math.max(40, W - leftPad - rightPad);
      var plotH = Math.max(60, H - topPad - bottomPad);
      var volH = Math.round(plotH * 0.17);
      var gap = 8;
      var priceH = Math.max(20, plotH - volH - gap);
      geom = {
        plotLeft: leftPad,
        plotW: plotW,
        right: leftPad + plotW,
        priceTop: topPad,
        priceH: priceH,
        volTop: topPad + priceH + gap,
        volH: volH
      };
    }

    function visibleCount() { return Math.max(1, view.i1 - view.i0); }
    function slotW() { return geom.plotW / visibleCount(); }
    function xOf(i) { return geom.plotLeft + (i - view.i0 + 0.5) * slotW(); }
    function indexAt(px) { return Math.floor((px - geom.plotLeft) / slotW()) + view.i0; }

    function priceBounds() {
      var lo = Infinity, hi = -Infinity;
      for (var i = view.i0; i < view.i1; i++) {
        var b = bars[i];
        if (!b) continue;
        if (b.l < lo) lo = b.l;
        if (b.h > hi) hi = b.h;
      }
      if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
      if (lo === hi) { var d = Math.abs(lo) * 0.01 || 1; lo -= d; hi += d; }
      var padD = (hi - lo) * 0.06;
      return { lo: lo - padD, hi: hi + padD };
    }

    function yOfPrice(p, pb) {
      return geom.priceTop + (pb.hi - p) / (pb.hi - pb.lo) * geom.priceH;
    }

    function roundRect(x, y, w, h, r) {
      var rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    function draw() {
      if (!W || !H) return;
      measure();
      var g = geom;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.textBaseline = 'middle';

      if (!bars.length || view.i1 <= view.i0) {
        ctx.fillStyle = css.text2;
        ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('—', W / 2, H / 2);
        return;
      }

      var pb = priceBounds();
      var maxAbs = Math.max(Math.abs(pb.lo), Math.abs(pb.hi));
      var digits = decimalsFor(maxAbs);
      priceFmtDigits = digits;

      var volMax = 0;
      for (var i = view.i0; i < view.i1; i++) {
        if (bars[i].v > volMax) volMax = bars[i].v;
      }
      if (volMax <= 0) volMax = 1;

      /* horizontal grid + price labels */
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.lineWidth = 1;
      var ticks = 5;
      ctx.textAlign = 'left';
      for (var k = 0; k <= ticks; k++) {
        var p = pb.lo + (pb.hi - pb.lo) * (k / ticks);
        var y = Math.round(yOfPrice(p, pb)) + 0.5;
        ctx.strokeStyle = css.border;
        ctx.beginPath();
        ctx.moveTo(g.plotLeft, y);
        ctx.lineTo(g.right, y);
        ctx.stroke();
        ctx.fillStyle = css.text2;
        ctx.fillText(fmtPrice(p, digits), g.right + 6, y);
      }

      /* vertical grid + time labels */
      var nTicks = Math.max(2, Math.min(7, Math.floor(g.plotW / 120)));
      for (var t = 0; t <= nTicks; t++) {
        var idx = view.i0 + Math.round((view.i1 - view.i0 - 1) * (t / nTicks));
        if (idx < view.i0 || idx >= view.i1) continue;
        var xi = Math.round(xOf(idx)) + 0.5;
        ctx.strokeStyle = css.border;
        ctx.beginPath();
        ctx.moveTo(xi, g.priceTop);
        ctx.lineTo(xi, g.volTop + g.volH);
        ctx.stroke();
        ctx.fillStyle = css.text2;
        ctx.textAlign = t === 0 ? 'left' : (t === nTicks ? 'right' : 'center');
        ctx.fillText(fmtTick(bars[idx].t), xi, g.volTop + g.volH + 13);
      }

      /* candles + volume */
      var slot = slotW();
      var bw = Math.max(1, Math.min(Math.round(slot * 0.62), 20));
      var half = bw / 2;
      for (var j = view.i0; j < view.i1; j++) {
        var b = bars[j];
        if (!b) continue;
        var x = g.plotLeft + (j - view.i0 + 0.5) * slot;
        var up = b.c >= b.o;
        var col = up ? css.up : css.down;

        var yO = yOfPrice(b.o, pb);
        var yC = yOfPrice(b.c, pb);
        var top = Math.min(yO, yC);
        var hgt = Math.max(1, Math.abs(yC - yO));

        /* wick */
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1, Math.min(2, Math.round(slot / 8)));
        var yH = yOfPrice(b.h, pb);
        var yL = yOfPrice(b.l, pb);
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, yH);
        ctx.lineTo(Math.round(x) + 0.5, yL);
        ctx.stroke();

        /* body */
        if (bw <= 1) {
          ctx.fillStyle = col;
          ctx.fillRect(Math.round(x), top, 1, hgt);
        } else {
          ctx.fillStyle = col;
          roundRect(Math.round(x - half), Math.round(top), bw, Math.max(1, Math.round(hgt)), bw > 4 ? 1.5 : 0);
          ctx.fill();
        }

        /* volume */
        if (b.v > 0) {
          var vh = Math.max(1, Math.round((b.v / volMax) * (g.volH - 2)));
          ctx.globalAlpha = 0.38;
          ctx.fillStyle = col;
          ctx.fillRect(Math.round(x - half), g.volTop + g.volH - vh, Math.max(1, bw), vh);
          ctx.globalAlpha = 1;
        }
      }

      /* last price line + tag */
      var last = bars[view.i1 - 1];
      var yLast = Math.round(yOfPrice(last.c, pb)) + 0.5;
      var prevC = view.i1 - 2 >= 0 ? bars[view.i1 - 2].c : last.o;
      var lastUp = last.c >= prevC;
      ctx.strokeStyle = lastUp ? css.up : css.down;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(g.plotLeft, yLast);
      ctx.lineTo(g.right, yLast);
      ctx.stroke();
      ctx.setLineDash([]);
      drawTag(fmtPrice(last.c, digits), g.right + 3, yLast, lastUp ? css.up : css.down, '#ffffff', 'left');

      /* crosshair */
      if (hover && hover.x >= g.plotLeft && hover.x <= g.right && hover.y >= g.priceTop && hover.y <= g.volTop + g.volH) {
        var hi = indexAt(hover.x);
        if (hi >= view.i0 && hi < view.i1) {
          var cx = Math.round(xOf(hi)) + 0.5;
          ctx.strokeStyle = css.text2;
          ctx.globalAlpha = 0.75;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, g.priceTop);
          ctx.lineTo(cx, g.volTop + g.volH);
          ctx.stroke();

          if (hover.y >= g.priceTop && hover.y <= g.priceTop + g.priceH) {
            var hy = Math.round(hover.y) + 0.5;
            ctx.beginPath();
            ctx.moveTo(g.plotLeft, hy);
            ctx.lineTo(g.right, hy);
            ctx.stroke();
            var hp = pb.hi - (hover.y - g.priceTop) / g.priceH * (pb.hi - pb.lo);
            drawTag(fmtPrice(hp, digits), g.right + 3, hy, css.text2, css.surface, 'left');
          }
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          drawTag(fmtDate(bars[hi].t), Math.min(Math.max(cx, g.plotLeft + 46), g.right - 46), g.volTop + g.volH + 13, css.text2, css.surface, 'center');
        }
      }

      updateLegend(hover && hover.x >= g.plotLeft && hover.x <= g.right ? indexAt(hover.x) : view.i1 - 1);
    }

    function drawTag(text, x, y, bg, fg, align) {
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      var tw = ctx.measureText(text).width + 10;
      var th = 18;
      var left = align === 'center' ? x - tw / 2 : x;
      if (align === 'center') {
        ctx.fillStyle = bg;
        roundRect(left, y - th / 2, tw, th, 4);
        ctx.fill();
      } else {
        ctx.fillStyle = bg;
        roundRect(left, y - th / 2, tw, th, 4);
        ctx.fill();
      }
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.fillText(text, left + tw / 2, y + 0.5);
      ctx.textAlign = 'left';
    }

    function updateLegend(i) {
      if (!legendEl) return;
      if (i < 0 || i >= bars.length) { legendEl.innerHTML = ''; return; }
      var b = bars[i];
      var prev = i > 0 ? bars[i - 1].c : b.o;
      var chg = b.c - prev;
      var pct = prev ? (chg / prev) * 100 : 0;
      var up = chg >= 0;
      var d = priceFmtDigits < 0 ? decimalsFor(Math.abs(b.c)) : priceFmtDigits;
      var cls = up ? 'lg-up' : 'lg-down';
      var sign = up ? '+' : '';
      legendEl.innerHTML =
        '<span class="lg-date">' + fmtDate(b.t) + '</span>' +
        '<span class="lg-item">O <b>' + fmtPrice(b.o, d) + '</b></span>' +
        '<span class="lg-item">H <b>' + fmtPrice(b.h, d) + '</b></span>' +
        '<span class="lg-item">L <b>' + fmtPrice(b.l, d) + '</b></span>' +
        '<span class="lg-item">C <b>' + fmtPrice(b.c, d) + '</b></span>' +
        '<span class="lg-item">V <b>' + fmtVol(b.v) + '</b></span>' +
        '<span class="lg-chg ' + cls + '">' + sign + fmtPrice(chg, d) + ' (' + sign + pct.toFixed(2) + '%)</span>';
    }

    /* ---------- view control ---------- */

    function clampView(i0, count) {
      var n = bars.length;
      count = Math.max(4, Math.min(count, n));
      i0 = Math.max(0, Math.min(i0, n - count));
      view.i0 = i0;
      view.i1 = i0 + count;
    }

    function resetView() {
      view.i0 = 0;
      view.i1 = bars.length;
      hover = null;
      draw();
    }

    function zoomAt(px, factor) {
      var n = bars.length;
      if (!n) return;
      var count = view.i1 - view.i0;
      var newCount = Math.max(4, Math.min(n, Math.round(count * factor)));
      if (newCount === count) return;
      var frac = Math.max(0, Math.min(1, (px - geom.plotLeft) / geom.plotW));
      var anchor = view.i0 + frac * count;
      clampView(Math.round(anchor - frac * newCount), newCount);
      draw();
    }

    /* ---------- events ---------- */

    function pos(ev) {
      var r = canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    }

    canvas.addEventListener('pointerdown', function (ev) {
      var p = pos(ev);
      pointers[ev.pointerId] = p;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      var ids = Object.keys(pointers);
      if (ids.length === 1) {
        drag = { x: p.x, i0: view.i0, i1: view.i1 };
        canvas.classList.add('is-dragging');
      } else if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var dist = Math.abs(a.x - b.x) || 1;
        var midX = (a.x + b.x) / 2;
        var frac = Math.max(0, Math.min(1, (midX - geom.plotLeft) / geom.plotW));
        pinch = { dist: dist, count: view.i1 - view.i0, frac: frac, anchor: view.i0 + frac * (view.i1 - view.i0) };
        drag = null;
      }
    });

    canvas.addEventListener('pointermove', function (ev) {
      var p = pos(ev);
      if (pointers[ev.pointerId]) pointers[ev.pointerId] = p;
      var ids = Object.keys(pointers);
      if (ids.length === 2 && pinch) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var dist = Math.abs(a.x - b.x) || 1;
        var newCount = Math.max(4, Math.min(bars.length, Math.round(pinch.count * (pinch.dist / dist))));
        clampView(Math.round(pinch.anchor - pinch.frac * newCount), newCount);
        draw();
        return;
      }
      if (drag) {
        var dx = p.x - drag.x;
        var shift = Math.round(-dx / slotW());
        var count = drag.i1 - drag.i0;
        clampView(drag.i0 + shift, count);
        hover = { x: p.x, y: p.y };
        draw();
        return;
      }
      hover = { x: p.x, y: p.y };
      draw();
    });

    function endPointer(ev) {
      delete pointers[ev.pointerId];
      if (Object.keys(pointers).length === 0) {
        drag = null;
        pinch = null;
        canvas.classList.remove('is-dragging');
      } else if (Object.keys(pointers).length === 1) {
        pinch = null;
        drag = null;
      }
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('pointerleave', function () {
      if (!drag) { hover = null; draw(); }
    });

    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var p = pos(ev);
      var factor = Math.exp(ev.deltaY * 0.0012);
      zoomAt(p.x, factor);
    }, { passive: false });

    canvas.addEventListener('dblclick', function (ev) {
      ev.preventDefault();
      resetView();
    });

    /* ---------- public API ---------- */

    function setSeries(arr, rk) {
      bars = parseBars(arr || []);
      rangeKey = rk || '1Y';
      hover = null;
      measure();
      resetView();
    }

    function clear() {
      bars = [];
      hover = null;
      draw();
    }

    function refresh() {
      readTheme();
      draw();
    }

    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        if (canvas.offsetParent !== null) draw();
      });
      ro.observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', function () { if (canvas.offsetParent !== null) draw(); });
    }

    readTheme();
    return { setSeries: setSeries, clear: clear, refresh: refresh, resize: function () { measure(); draw(); } };
  }

  window.MCChart = { create: create };
})();
