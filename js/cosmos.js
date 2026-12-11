/* sumiger.me — Dreamcore soft drifting mist orbs & tiny nostalgic sparkles.
 * Respects prefers-reduced-motion; zero external dependencies. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !document.body) {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  function init() {
    if (document.getElementById("cosmos-canvas")) return;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canvas = document.createElement("canvas");
    canvas.id = "cosmos-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var w = 0;
    var h = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var orbs = [];
    var motes = [];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Soft out-of-focus dreamcore light blobs
      var palette = [
        "255,250,224",
        "229,204,242",
        "192,232,226",
        "204,220,248"
      ];
      orbs = [];
      for (var i = 0; i < 8; i++) {
        orbs.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 70 + Math.random() * 130,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.14,
          color: palette[i % palette.length],
          a: 0.18 + Math.random() * 0.16
        });
      }

      // Tiny floating dust motes in afternoon fluorescent light
      motes = [];
      var moteCount = Math.min(Math.max(Math.floor((w * h) / 28000), 18), 42);
      for (var j = 0; j < moteCount; j++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 2.2,
          vy: -0.06 - Math.random() * 0.12,
          vx: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2,
          a: 0.25 + Math.random() * 0.35
        });
      }
      if (reduced) draw(0);
    }

    var raf = 0;
    function draw(t) {
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < orbs.length; i++) {
        var o = orbs[i];
        if (!reduced) {
          o.x += o.vx;
          o.y += o.vy;
          if (o.x < -o.r) o.x = w + o.r;
          if (o.x > w + o.r) o.x = -o.r;
          if (o.y < -o.r) o.y = h + o.r;
          if (o.y > h + o.r) o.y = -o.r;
        }
        var grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        grad.addColorStop(0, "rgba(" + o.color + "," + o.a.toFixed(3) + ")");
        grad.addColorStop(1, "rgba(" + o.color + ",0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (var j = 0; j < motes.length; j++) {
        var m = motes[j];
        if (!reduced) {
          m.x += m.vx + Math.sin(t * 0.0008 + m.phase) * 0.06;
          m.y += m.vy;
          if (m.y < -6) m.y = h + 6;
          if (m.x < -6) m.x = w + 6;
          if (m.x > w + 6) m.x = -6;
        }
        var alpha = reduced ? m.a : m.a * (0.6 + 0.4 * Math.sin(t * 0.0014 + m.phase));
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + alpha.toFixed(3) + ")";
        ctx.fill();
      }

      if (!reduced) raf = window.requestAnimationFrame(draw);
    }

    resize();
    if (!reduced) raf = window.requestAnimationFrame(draw);

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    });
    document.addEventListener("visibilitychange", function () {
      if (reduced) return;
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = window.requestAnimationFrame(draw);
      }
    });
  }
})();
