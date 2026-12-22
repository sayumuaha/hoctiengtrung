(function () {
  'use strict';

  window.HanNgu = window.HanNgu || {};

  function HanziCanvas(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = Object.assign({
      guideChar: '汉',
      showGuide: true,
      inkColor: '#1C1917',
      brushSize: 12,
      onChange: null
    }, options || {});

    this.strokes = [];
    this.currentStroke = null;
    this.drawing = false;
    this.replayTimer = null;
    this.size = 380;

    this._onPointerDown = this.handlePointerDown.bind(this);
    this._onPointerMove = this.handlePointerMove.bind(this);
    this._onPointerUp = this.handlePointerUp.bind(this);

    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointercancel', this._onPointerUp);

    this.resize();
  }

  HanziCanvas.prototype.destroy = function () {
    if (this.replayTimer) {
      cancelAnimationFrame(this.replayTimer);
      this.replayTimer = null;
    }
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
  };

  HanziCanvas.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var cssSize = Math.max(200, Math.round(rect.width || 380));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = cssSize;
    this.canvas.width = Math.round(cssSize * dpr);
    this.canvas.height = Math.round(cssSize * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  };

  HanziCanvas.prototype.isDark = function () {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  };

  HanziCanvas.prototype.drawGrid = function () {
    var ctx = this.ctx;
    var s = this.size;
    var dark = this.isDark();

    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = dark ? '#231F1B' : '#FFFDF8';
    ctx.fillRect(0, 0, s, s);

    // Mễ tự cách dashed lines
    ctx.save();
    ctx.strokeStyle = dark ? 'rgba(224, 88, 80, 0.32)' : 'rgba(200, 62, 55, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 6]);

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();

    // Diagonals
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, s);
    ctx.moveTo(s, 0);
    ctx.lineTo(0, s);
    ctx.stroke();
    ctx.restore();

    // Faint target Hanzi watermark
    if (this.options.showGuide && this.options.guideChar) {
      ctx.save();
      ctx.fillStyle = dark ? 'rgba(245, 242, 235, 0.14)' : 'rgba(28, 25, 23, 0.11)';
      ctx.font = '600 ' + Math.round(s * 0.72) + 'px "Noto Serif SC", "Microsoft YaHei", "PingFang SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.options.guideChar, s / 2, s / 2 + s * 0.03);
      ctx.restore();
    }
  };

  HanziCanvas.prototype.drawStroke = function (stroke, maxPts) {
    if (!stroke || !stroke.points || !stroke.points.length) return;
    var ctx = this.ctx;
    var pts = stroke.points;
    var limit = typeof maxPts === 'number' ? Math.min(maxPts, pts.length) : pts.length;
    if (limit <= 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var ink = stroke.color;
    if (this.isDark() && ink === '#1C1917') ink = '#F5F2EB';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;

    if (limit === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x * this.size, pts[0].y * this.size, pts[0].w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (var i = 1; i < limit; i++) {
        var p0 = pts[i - 1];
        var p1 = pts[i];
        ctx.beginPath();
        ctx.lineWidth = p1.w;
        ctx.moveTo(p0.x * this.size, p0.y * this.size);
        ctx.lineTo(p1.x * this.size, p1.y * this.size);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  HanziCanvas.prototype.render = function () {
    this.drawGrid();
    for (var i = 0; i < this.strokes.length; i++) {
      this.drawStroke(this.strokes[i]);
    }
    if (this.currentStroke) {
      this.drawStroke(this.currentStroke);
    }
  };

  HanziCanvas.prototype.getPoint = function (ev) {
    var rect = this.canvas.getBoundingClientRect();
    var x = (ev.clientX - rect.left) / rect.width;
    var y = (ev.clientY - rect.top) / rect.height;
    return {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
      t: Date.now()
    };
  };

  HanziCanvas.prototype.handlePointerDown = function (ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (this.replayTimer) {
      cancelAnimationFrame(this.replayTimer);
      this.replayTimer = null;
    }
    ev.preventDefault();
    try {
      this.canvas.setPointerCapture(ev.pointerId);
    } catch (e) {}

    var pt = this.getPoint(ev);
    var w = this.options.brushSize * 1.05;
    this.drawing = true;
    this.currentStroke = {
      color: this.options.inkColor,
      points: [{ x: pt.x, y: pt.y, t: pt.t, w: w }]
    };
    this.render();
  };

  HanziCanvas.prototype.handlePointerMove = function (ev) {
    if (!this.drawing || !this.currentStroke) return;
    ev.preventDefault();
    var pt = this.getPoint(ev);
    var pts = this.currentStroke.points;
    var prev = pts[pts.length - 1];
    var dx = (pt.x - prev.x) * this.size;
    var dy = (pt.y - prev.y) * this.size;
    var dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;

    var dt = Math.max(1, pt.t - prev.t);
    var speed = dist / dt; // px per ms
    var base = this.options.brushSize;
    var targetW = Math.max(base * 0.48, Math.min(base * 1.25, base * 1.18 - speed * 4.5));
    var w = prev.w * 0.6 + targetW * 0.4;

    pts.push({ x: pt.x, y: pt.y, t: pt.t, w: w });
    this.render();
  };

  HanziCanvas.prototype.handlePointerUp = function () {
    if (!this.drawing) return;
    this.drawing = false;
    if (this.currentStroke && this.currentStroke.points.length) {
      this.strokes.push(this.currentStroke);
      this.currentStroke = null;
      this.render();
      if (this.options.onChange) this.options.onChange(this.strokes.length);
    }
  };

  HanziCanvas.prototype.setGuideChar = function (ch, clearStrokes) {
    this.options.guideChar = ch;
    if (clearStrokes) {
      this.strokes = [];
      this.currentStroke = null;
    }
    this.render();
    if (clearStrokes && this.options.onChange) this.options.onChange(0);
  };

  HanziCanvas.prototype.setShowGuide = function (show) {
    this.options.showGuide = !!show;
    this.render();
  };

  HanziCanvas.prototype.setInkColor = function (color) {
    this.options.inkColor = color;
  };

  HanziCanvas.prototype.setBrushSize = function (size) {
    this.options.brushSize = Number(size) || 12;
  };

  HanziCanvas.prototype.undo = function () {
    if (!this.strokes.length) return;
    this.strokes.pop();
    this.render();
    if (this.options.onChange) this.options.onChange(this.strokes.length);
  };

  HanziCanvas.prototype.clear = function () {
    if (this.replayTimer) {
      cancelAnimationFrame(this.replayTimer);
      this.replayTimer = null;
    }
    this.strokes = [];
    this.currentStroke = null;
    this.render();
    if (this.options.onChange) this.options.onChange(0);
  };

  HanziCanvas.prototype.replay = function () {
    if (!this.strokes.length) return false;
    if (this.replayTimer) {
      cancelAnimationFrame(this.replayTimer);
      this.replayTimer = null;
    }
    var self = this;
    var sIdx = 0;
    var pIdx = 1;
    var frameCount = 0;

    function step() {
      frameCount++;
      self.drawGrid();
      for (var i = 0; i < sIdx; i++) {
        self.drawStroke(self.strokes[i]);
      }
      self.drawStroke(self.strokes[sIdx], pIdx);

      if (frameCount % 1 === 0) {
        pIdx += 2;
        if (pIdx > self.strokes[sIdx].points.length) {
          sIdx++;
          pIdx = 1;
        }
      }

      if (sIdx < self.strokes.length) {
        self.replayTimer = requestAnimationFrame(step);
      } else {
        self.replayTimer = null;
        self.render();
      }
    }

    step();
    return true;
  };

  HanziCanvas.prototype.getStrokeCount = function () {
    return this.strokes.length;
  };

  window.HanNgu.Writer = {
    HanziCanvas: HanziCanvas
  };
})();
