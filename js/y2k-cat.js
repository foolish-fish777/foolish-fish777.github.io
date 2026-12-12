/* sumiger.me — Interactive Y2K Edge-Peeking Kitten hugging a chunky 2000s CRT TV.
 * Slides out from the right screen edge on scroll, click, or option hover,
 * tracks the scrollbar or clicked element's vertical position, and blinks naturally. */
(function () {
  "use strict";

  var OPEN_SRC = "/images/y2k-cat-tv.png";
  var BLINK_SRC = "/images/y2k-cat-tv-blink.png";
  var CHANNELS = [
    "CH-00 // 2000",
    "AV-1 · 60Hz",
    "喵? 看着你",
    "Win2000.cat",
    "SIGNAL OK",
    "千禧频道"
  ];

  function isWelcomeBlocking() {
    var html = document.documentElement;
    return html.classList.contains("welcome-open") || html.classList.contains("welcome-pending");
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function init() {
    if (document.getElementById("y2k-edge-cat")) return;

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Preload both frames so blinking never flickers
    var preOpen = new Image();
    preOpen.src = OPEN_SRC;
    var preBlink = new Image();
    preBlink.src = BLINK_SRC;

    var root = document.createElement("aside");
    root.id = "y2k-edge-cat";
    root.className = "y2k-edge-cat";
    root.setAttribute("aria-hidden", "true");

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "y2k-cat-btn";
    btn.tabIndex = -1;
    btn.title = "千禧小猫";

    var bubble = document.createElement("span");
    bubble.className = "y2k-cat-bubble";
    bubble.textContent = "CH-00 // 2000";

    var stage = document.createElement("span");
    stage.className = "y2k-cat-stage";

    var imgOpen = document.createElement("img");
    imgOpen.className = "y2k-cat-img y2k-cat-img--open";
    imgOpen.src = OPEN_SRC;
    imgOpen.alt = "";
    imgOpen.width = 420;
    imgOpen.height = 351;
    imgOpen.decoding = "async";

    var imgBlink = document.createElement("img");
    imgBlink.className = "y2k-cat-img y2k-cat-img--blink";
    imgBlink.src = BLINK_SRC;
    imgBlink.alt = "";
    imgBlink.width = 420;
    imgBlink.height = 351;
    imgBlink.decoding = "async";

    stage.appendChild(imgOpen);
    stage.appendChild(imgBlink);
    btn.appendChild(bubble);
    btn.appendChild(stage);
    root.appendChild(btn);
    document.body.appendChild(root);

    var hideTimer = 0;
    var bubbleTimer = 0;
    var blinkLoopTimer = 0;
    var blinkOffTimer = 0;
    var chIdx = 0;
    var isShown = false;

    function setVerticalPercent(pct) {
      var clamped = clamp(pct, 15, 78);
      root.style.setProperty("--cat-top", clamped.toFixed(1) + "vh");
    }

    function doBlink(doubleBlink) {
      if (reduced) return;
      clearTimeout(blinkOffTimer);
      root.classList.add("is-blinking");
      blinkOffTimer = setTimeout(function () {
        root.classList.remove("is-blinking");
        if (doubleBlink) {
          blinkOffTimer = setTimeout(function () {
            root.classList.add("is-blinking");
            blinkOffTimer = setTimeout(function () {
              root.classList.remove("is-blinking");
            }, 135);
          }, 130);
        }
      }, 150);
    }

    function scheduleNextBlink() {
      clearTimeout(blinkLoopTimer);
      if (reduced) return;
      var delay = 2100 + Math.floor(Math.random() * 2400);
      blinkLoopTimer = setTimeout(function () {
        if (isShown && !document.hidden && !isWelcomeBlocking()) {
          doBlink(Math.random() < 0.25);
        }
        scheduleNextBlink();
      }, delay);
    }

    function showBubble(text, ms) {
      if (text) bubble.textContent = text;
      root.classList.add("has-bubble");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        root.classList.remove("has-bubble");
      }, ms || 1900);
    }

    function reveal(mode, durationMs) {
      if (isWelcomeBlocking()) return;
      isShown = true;
      root.classList.add("is-visible");
      root.classList.toggle("is-watching-click", mode === "click");
      root.classList.toggle("is-watching-scroll", mode === "scroll");

      clearTimeout(hideTimer);
      var stay = durationMs || (window.innerWidth <= 768 ? 3200 : 4800);
      hideTimer = setTimeout(function () {
        isShown = false;
        root.classList.remove("is-visible", "is-watching-click", "is-watching-scroll");
      }, stay);
    }

    // Track scroll position along the scrollbar
    var scrollTick = false;
    var lastScrollBlink = 0;
    function onScroll() {
      if (isWelcomeBlocking()) return;
      if (scrollTick) return;
      scrollTick = true;
      window.requestAnimationFrame(function () {
        scrollTick = false;
        var doc = document.documentElement;
        var maxScroll = Math.max(1, (doc.scrollHeight || 0) - window.innerHeight);
        var ratio = clamp((window.scrollY || window.pageYOffset || 0) / maxScroll, 0, 1);
        setVerticalPercent(18 + ratio * 58);
        var wasShown = isShown;
        reveal("scroll");
        var now = Date.now();
        if (!wasShown || now - lastScrollBlink > 2600) {
          lastScrollBlink = now;
          setTimeout(function () { doBlink(false); }, 260);
        }
      });
    }

    // Peek at clicked option / click vertical coordinate
    function onPointerClick(ev) {
      if (isWelcomeBlocking()) return;
      if (root.contains(ev.target)) return;
      var y = typeof ev.clientY === "number" ? ev.clientY : window.innerHeight * 0.5;
      var pct = (y / Math.max(1, window.innerHeight)) * 100 - 8;
      setVerticalPercent(pct);
      reveal("click");
      setTimeout(function () { doBlink(true); }, 220);
    }

    // On desktop, also peek curiously when hovering menu / app options
    function onOptionHover(ev) {
      if (isWelcomeBlocking() || window.innerWidth <= 900) return;
      var target = ev.target && ev.target.closest
        ? ev.target.closest(".index-list a, .ritual-btn, .quiet-entry-link, .site-nav a")
        : null;
      if (!target) return;
      var rect = target.getBoundingClientRect();
      var pct = ((rect.top + rect.height * 0.5) / Math.max(1, window.innerHeight)) * 100 - 8;
      setVerticalPercent(pct);
      reveal("click", 4200);
    }

    // Clicking the kitten directly gives a happy bounce, double-blink & channel tag
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      reveal("click", 5200);
      root.classList.remove("is-booped");
      void root.offsetWidth;
      root.classList.add("is-booped");
      doBlink(true);
      chIdx = (chIdx + 1) % CHANNELS.length;
      showBubble(CHANNELS[chIdx], 2100);
      setTimeout(function () {
        root.classList.remove("is-booped");
      }, 420);
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onPointerClick, true);
    document.addEventListener("mouseover", onOptionHover, true);

    // Subtle initial greeting shortly after entering past the splash screen
    var introDone = false;
    function tryIntroPeek() {
      if (introDone || isWelcomeBlocking()) return;
      introDone = true;
      setVerticalPercent(56);
      setTimeout(function () {
        if (isWelcomeBlocking()) return;
        reveal("scroll", 3400);
        setTimeout(function () { doBlink(true); }, 420);
      }, 650);
    }

    var obs = new MutationObserver(function () {
      if (!isWelcomeBlocking()) tryIntroPeek();
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (!isWelcomeBlocking()) tryIntroPeek();

    scheduleNextBlink();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
