/* sumiger.me — subtle nocturnal starfield & celestial atmosphere.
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
    var stars = [];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.min(Math.max(Math.floor((w * h) / 18000), 36), 95);
      stars = [];
      for (var i = 0; i < count; i++) {
        var tone = Math.random();
        var color = tone < 0.55 ? "239,234,225" : (tone < 0.82 ? "216,188,138" : "178,156,232");
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.55 + Math.random() * 1.25,
          a: 0.14 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
          speed: 0.0004 + Math.random() * 0.001,
          drift: (Math.random() - 0.5) * 0.035,
          color: color
        });
      }
      if (reduced) draw(0);
    }

    var raf = 0;
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var alpha = reduced ? st.a : st.a * (0.55 + 0.45 * Math.sin(t * st.speed + st.phase));
        if (!reduced) {
          st.y -= 0.025;
          st.x += st.drift;
          if (st.y < -4) st.y = h + 4;
          if (st.x < -4) st.x = w + 4;
          if (st.x > w + 4) st.x = -4;
        }
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + st.color + "," + alpha.toFixed(3) + ")";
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
