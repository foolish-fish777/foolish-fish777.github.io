/* sumiger.me — subtle afternoon sunlit dust motes drifting across the Dreamcore corridor. */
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
    if (reduced) return;

    var canvas = document.createElement("canvas");
    canvas.id = "cosmos-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var w = 0;
    var h = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var motes = [];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var count = Math.min(Math.max(Math.floor((w * h) / 36000), 14), 32);
      motes = [];
      for (var i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.1 + Math.random() * 2.0,
          vy: -0.05 - Math.random() * 0.1,
          vx: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2,
          a: 0.22 + Math.random() * 0.34
        });
      }
    }

    var raf = 0;
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        m.x += m.vx + Math.sin(t * 0.0007 + m.phase) * 0.06;
        m.y += m.vy;
        if (m.y < -6) m.y = h + 6;
        if (m.x < -6) m.x = w + 6;
        if (m.x > w + 6) m.x = -6;
        var alpha = m.a * (0.55 + 0.45 * Math.sin(t * 0.0012 + m.phase));
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,253,242," + alpha.toFixed(3) + ")";
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    }

    resize();
    raf = window.requestAnimationFrame(draw);

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = window.requestAnimationFrame(draw);
      }
    });
  }
})();
