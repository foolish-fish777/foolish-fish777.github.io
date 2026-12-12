/* sumiger.me — Y2K Frutiger Aero ambient floating iridescent soap bubbles & 4-point chrome sparkles. */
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
    var bubbles = [];
    var stars = [];

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var bCount = Math.min(Math.max(Math.floor((w * h) / 72000), 8), 18);
      bubbles = [];
      for (var i = 0; i < bCount; i++) {
        bubbles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 6 + Math.random() * 16,
          vy: -0.14 - Math.random() * 0.22,
          vx: (Math.random() - 0.5) * 0.14,
          phase: Math.random() * Math.PI * 2,
          hue: 185 + Math.random() * 145,
          a: 0.22 + Math.random() * 0.24
        });
      }

      var sCount = Math.min(Math.max(Math.floor((w * h) / 68000), 8), 18);
      stars = [];
      for (var j = 0; j < sCount; j++) {
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          size: 3.5 + Math.random() * 5.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.0016 + Math.random() * 0.0018,
          a: 0.35 + Math.random() * 0.4
        });
      }
    }

    function drawStar(x, y, s, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(0, 0, s, 0);
      ctx.quadraticCurveTo(0, 0, 0, s);
      ctx.quadraticCurveTo(0, 0, -s, 0);
      ctx.quadraticCurveTo(0, 0, 0, -s);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 255, 255, " + alpha.toFixed(3) + ")";
      ctx.fill();
      ctx.restore();
    }

    var raf = 0;
    function draw(t) {
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < bubbles.length; i++) {
        var b = bubbles[i];
        b.x += b.vx + Math.sin(t * 0.0008 + b.phase) * 0.18;
        b.y += b.vy;
        if (b.y < -b.r * 2) {
          b.y = h + b.r * 2;
          b.x = Math.random() * w;
        }
        if (b.x < -b.r * 2) b.x = w + b.r * 2;
        if (b.x > w + b.r * 2) b.x = -b.r * 2;

        // Translucent iridescent Y2K soap bubble
        var grad = ctx.createRadialGradient(
          b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.08,
          b.x, b.y, b.r
        );
        grad.addColorStop(0, "rgba(255, 255, 255, " + (b.a * 1.35).toFixed(3) + ")");
        grad.addColorStop(0.55, "hsla(" + b.hue.toFixed(0) + ", 90%, 82%, " + (b.a * 0.25).toFixed(3) + ")");
        grad.addColorStop(0.88, "hsla(" + ((b.hue + 65) % 360).toFixed(0) + ", 95%, 78%, " + (b.a * 0.72).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(255, 255, 255, " + (b.a * 0.95).toFixed(3) + ")");

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp specular highlight dot
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.34, b.y - b.r * 0.34, Math.max(1.2, b.r * 0.18), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, " + Math.min(0.85, b.a * 2.1).toFixed(3) + ")";
        ctx.fill();
      }

      for (var j = 0; j < stars.length; j++) {
        var st = stars[j];
        var pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
        drawStar(st.x, st.y, st.size * (0.75 + 0.35 * pulse), st.a * pulse);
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
