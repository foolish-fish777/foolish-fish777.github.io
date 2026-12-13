/* sumiger.me — Interactive Draggable Y2K CRT Kitten (Web Pet)
 * - Peeks out from the right screen edge on scroll, click, or option hover.
 * - Left-click drag (or touch drag) anywhere on screen with physics tilt & reactions.
 * - Drop near the right edge or double-click to dock back beside the scrollbar.
 * - Rich absurd Y2K Millennium responses, context-aware hover chatter, and natural blinking. */
(function () {
  "use strict";

  var OPEN_SRC = "/images/y2k-cat-tv.png";
  var BLINK_SRC = "/images/y2k-cat-tv-blink.png";

  var CLICK_LINES = [
    "CH-00 // 欢迎回到2000年",
    "AV-1 · 60Hz 信号良好",
    "别戳CRT，有静电！噼啪！",
    "滋滋滋…正在拨号上网 56k",
    "拍两下大屁股电视会更清楚",
    "喵？今天在看哪个 App？",
    "内存还剩 64MB，省着点用",
    "千禧虫正在电视后面打盹",
    "已切换到 AV-2：雪花频道",
    "警告：猫猫可爱值溢出",
    "滴滴滴——网页正在缓冲",
    "刚才好像闪过一只电子金鱼",
    "这台显像管还能再战三十年",
    "试着按住左键把我拖走吧！",
    "不要把磁铁靠近我的电视！",
    "Win2000.cat 正在后台运行",
    "今天千禧公园里风挺大的",
    "眨眨眼…正在校准色条",
    "你点了我一下，电视抖了两下",
    "检测到人类光标正在靠近",
    "频道 03：午后阳光与空白页",
    "提示：双击我可以瞬间回边上"
  ];

  var DRAG_LINES = [
    "诶诶别拎我！！",
    "小心大屁股电视要掉啦！",
    "信号天线歪了歪了！",
    "哇——起飞了喵！",
    "准备把我放去屏幕哪儿？",
    "这台CRT很沉的，轻点拎！"
  ];

  var DROP_LINES = [
    "着陆成功 · 60Hz",
    "这里信号还挺稳的",
    "好吧，我就坐这儿看你",
    "已就位！双击我可回滚动条边",
    "新工位确认，继续看彩条",
    "电视放稳了，没摔坏！"
  ];

  var DOCK_LINES = [
    "咻——回到滚动条旁边坐好！",
    "重新贴边成功 · 60Hz",
    "还是滚动条旁边最有安全感"
  ];

  var FAST_SCROLL_LINES = [
    "滚太快啦，电视晃晕了！",
    "等等我，滚动条太滑了！",
    "呼——风好大，抱紧电视！",
    "慢点滚，雪花屏要甩出来了"
  ];

  var IDLE_FREE_LINES = [
    "好安静…放点雪花屏吧",
    "眨眨眼…在等你点我",
    "嘀——显像管预热中",
    "今天也要好好摸鱼（不是）"
  ];

  var HOVER_HINTS = [
    { match: "max-timetable", lines: ["这个课表不会掉线", "看看今天要上什么课"] },
    { match: "unzip-bao", lines: ["咔嚓，把压缩包解开", "里面藏了千禧档案吗？"] },
    { match: "watanabe-bookkeeping", lines: ["今天花钱了吗喵？", "记账要老实记哦"] },
    { match: "forum", lines: ["去留一句2000年的暗号", "猫猫帮你看着留言板"] },
    { match: "thoughts", lines: ["嘘，里面有道暗号门", "你知道是哪所高中吗？"] },
    { match: "privacy", lines: ["正经的隐私文档在此", "千禧猫从不乱看隐私"] },
    { match: "copy-email", lines: ["滴——复制好发邮件！", "56k 正在拨号送信"] }
  ];

  function isWelcomeBlocking() {
    var html = document.documentElement;
    return html.classList.contains("welcome-open") || html.classList.contains("welcome-pending");
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function pick(list, lastText) {
    if (!list || !list.length) return "";
    if (list.length === 1) return list[0];
    var cand = list[Math.floor(Math.random() * list.length)];
    if (cand === lastText) {
      cand = list[(list.indexOf(cand) + 1) % list.length];
    }
    return cand;
  }

  function timeGreeting() {
    var h = new Date().getHours();
    if (h < 6) return "凌晨还在上网？电视陪你亮着";
    if (h < 12) return "早安 · 公元2000年 60Hz";
    if (h < 18) return "午后信号良好 · 可以拖走我哦";
    return "晚上好 · CRT 刚预热好";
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
    root.setAttribute("aria-label", "可拖动的千禧电视小猫");

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "y2k-cat-btn";
    btn.title = "点击互动 / 左键按住拖动 / 双击回到边缘";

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
    imgOpen.draggable = false;
    imgOpen.decoding = "async";

    var imgBlink = document.createElement("img");
    imgBlink.className = "y2k-cat-img y2k-cat-img--blink";
    imgBlink.src = BLINK_SRC;
    imgBlink.alt = "";
    imgBlink.width = 420;
    imgBlink.height = 351;
    imgBlink.draggable = false;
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
    var idleChatterTimer = 0;
    var isShown = false;
    var isFree = false;
    var isDragging = false;
    var lastBubbleText = "";
    var clickCount = 0;
    var freeX = 0;
    var freeY = 0;

    function setVerticalPercent(pct) {
      var clamped = clamp(pct, 15, 78);
      root.style.setProperty("--cat-top", clamped.toFixed(1) + "vh");
    }

    function updateBubbleSide() {
      if (!isFree) {
        root.classList.remove("bubble-right");
        return;
      }
      var rect = root.getBoundingClientRect();
      root.classList.toggle("bubble-right", rect.left < 120);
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

    function triggerBoop() {
      root.classList.remove("is-booped");
      void root.offsetWidth;
      root.classList.add("is-booped");
      setTimeout(function () {
        root.classList.remove("is-booped");
      }, 420);
    }

    function showBubble(text, ms) {
      if (!text) return;
      lastBubbleText = text;
      bubble.textContent = text;
      updateBubbleSide();
      root.classList.add("has-bubble");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        root.classList.remove("has-bubble");
      }, ms || 2400);
    }

    function scheduleNextBlink() {
      clearTimeout(blinkLoopTimer);
      if (reduced) return;
      var delay = 2000 + Math.floor(Math.random() * 2400);
      blinkLoopTimer = setTimeout(function () {
        if ((isShown || isFree) && !document.hidden && !isWelcomeBlocking()) {
          doBlink(Math.random() < 0.28);
        }
        scheduleNextBlink();
      }, delay);
    }

    function scheduleIdleChatter() {
      clearTimeout(idleChatterTimer);
      idleChatterTimer = setTimeout(function () {
        if (isFree && !isDragging && !document.hidden && !isWelcomeBlocking()) {
          doBlink(true);
          showBubble(pick(IDLE_FREE_LINES, lastBubbleText), 2400);
        }
        scheduleIdleChatter();
      }, 16000 + Math.floor(Math.random() * 14000));
    }

    function reveal(mode, durationMs) {
      if (isWelcomeBlocking() || isFree) return;
      isShown = true;
      root.classList.add("is-visible");
      root.classList.toggle("is-watching-click", mode === "click");
      root.classList.toggle("is-watching-scroll", mode === "scroll");

      clearTimeout(hideTimer);
      var stay = durationMs || (window.innerWidth <= 768 ? 3400 : 5200);
      hideTimer = setTimeout(function () {
        if (isFree || isDragging) return;
        isShown = false;
        root.classList.remove("is-visible", "is-watching-click", "is-watching-scroll");
      }, stay);
    }

    function applyFreeCoords(x, y) {
      var w = root.offsetWidth || 160;
      var h = root.offsetHeight || 135;
      freeX = clamp(x, -12, Math.max(0, window.innerWidth - w + 12));
      freeY = clamp(y, 12, Math.max(12, window.innerHeight - h - 8));
      root.style.left = freeX.toFixed(1) + "px";
      root.style.top = freeY.toFixed(1) + "px";
      root.style.right = "auto";
      updateBubbleSide();
    }

    function enterFreeMode(x, y) {
      clearTimeout(hideTimer);
      isFree = true;
      isShown = true;
      root.classList.add("is-free", "is-visible");
      root.classList.remove("is-watching-click", "is-watching-scroll");
      applyFreeCoords(x, y);
    }

    function dockBackToEdge(sayLine) {
      var rect = root.getBoundingClientRect();
      var pct = ((rect.top + rect.height * 0.5) / Math.max(1, window.innerHeight)) * 100;
      isFree = false;
      isDragging = false;
      root.classList.remove("is-free", "is-dragging", "bubble-right");
      root.style.left = "";
      root.style.top = "";
      root.style.right = "";
      root.style.setProperty("--cat-tilt", "0deg");
      setVerticalPercent(pct);
      reveal("click", 4600);
      triggerBoop();
      doBlink(true);
      if (sayLine) showBubble(pick(DOCK_LINES, lastBubbleText), 2400);
    }

    // ---- Left-Click & Touch Dragging ----
    var ptrId = null;
    var downX = 0;
    var downY = 0;
    var offsetX = 0;
    var offsetY = 0;
    var lastMoveX = 0;
    var draggedThisGesture = false;
    var lastClickAt = 0;

    btn.addEventListener("pointerdown", function (ev) {
      // Only primary (left) mouse button or touch/pen
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (isWelcomeBlocking()) return;

      ev.stopPropagation();
      ptrId = ev.pointerId;
      downX = ev.clientX;
      downY = ev.clientY;
      lastMoveX = ev.clientX;
      draggedThisGesture = false;

      var rect = root.getBoundingClientRect();
      offsetX = ev.clientX - rect.left;
      offsetY = ev.clientY - rect.top;

      try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
    });

    btn.addEventListener("pointermove", function (ev) {
      if (ptrId === null || ev.pointerId !== ptrId) return;

      var dx = ev.clientX - downX;
      var dy = ev.clientY - downY;

      if (!isDragging && (dx * dx + dy * dy) > 25) {
        isDragging = true;
        draggedThisGesture = true;
        enterFreeMode(ev.clientX - offsetX, ev.clientY - offsetY);
        root.classList.add("is-dragging");
        doBlink(false);
        showBubble(pick(DRAG_LINES, lastBubbleText), 2200);
      }

      if (isDragging) {
        ev.preventDefault();
        var vx = ev.clientX - lastMoveX;
        lastMoveX = ev.clientX;
        var tilt = clamp(vx * 0.85, -16, 16);
        root.style.setProperty("--cat-tilt", tilt.toFixed(1) + "deg");
        applyFreeCoords(ev.clientX - offsetX, ev.clientY - offsetY);
      }
    });

    function finishPointer(ev) {
      if (ptrId === null || ev.pointerId !== ptrId) return;
      try { btn.releasePointerCapture(ev.pointerId); } catch (e) {}
      ptrId = null;

      if (isDragging) {
        isDragging = false;
        root.classList.remove("is-dragging");
        root.style.setProperty("--cat-tilt", "0deg");

        var rect = root.getBoundingClientRect();
        var distRight = window.innerWidth - rect.right;
        if (distRight <= 46) {
          dockBackToEdge(true);
        } else {
          triggerBoop();
          doBlink(true);
          showBubble(pick(DROP_LINES, lastBubbleText), 2600);
        }
      }
    }

    btn.addEventListener("pointerup", finishPointer);
    btn.addEventListener("pointercancel", finishPointer);

    // Prevent native image drag ghost
    btn.addEventListener("dragstart", function (ev) { ev.preventDefault(); });

    // Click & Double-Click responses
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (draggedThisGesture) {
        draggedThisGesture = false;
        return;
      }

      var now = Date.now();
      var isDouble = (now - lastClickAt) < 340;
      lastClickAt = now;

      if (isDouble) {
        if (isFree) {
          dockBackToEdge(true);
        } else {
          reveal("click", 5200);
          triggerBoop();
          doBlink(true);
          showBubble("拍了两下电视，雪花少了一半！", 2500);
        }
        return;
      }

      clickCount += 1;
      if (!isFree) reveal("click", 5400);
      triggerBoop();
      doBlink(true);

      var reply;
      if (clickCount === 1) {
        reply = "喵！可以按住左键把我拖走哦";
      } else if (clickCount === 5) {
        reply = "再戳CRT就要消磁啦！嗡——";
      } else if (clickCount === 10) {
        reply = "第10次摸猫成就达成 · 千禧之友";
      } else if (clickCount === 20) {
        reply = "你真的好喜欢这台大屁股电视啊";
      } else {
        reply = pick(CLICK_LINES, lastBubbleText);
      }
      showBubble(reply, 2600);
    });

    // ---- Scroll Tracking & Fast-Scroll Reaction ----
    var scrollTick = false;
    var lastScrollY = window.scrollY || 0;
    var lastScrollT = Date.now();
    var lastScrollBlink = 0;
    var lastFastScrollMsg = 0;

    function onScroll() {
      if (isWelcomeBlocking()) return;
      if (scrollTick) return;
      scrollTick = true;
      window.requestAnimationFrame(function () {
        scrollTick = false;
        var now = Date.now();
        var curY = window.scrollY || window.pageYOffset || 0;
        var dt = Math.max(16, now - lastScrollT);
        var speed = Math.abs(curY - lastScrollY) / (dt / 1000);
        lastScrollY = curY;
        lastScrollT = now;

        if (!isFree) {
          var doc = document.documentElement;
          var maxScroll = Math.max(1, (doc.scrollHeight || 0) - window.innerHeight);
          var ratio = clamp(curY / maxScroll, 0, 1);
          setVerticalPercent(18 + ratio * 58);
          var wasShown = isShown;
          reveal("scroll");
          if (!wasShown || now - lastScrollBlink > 2600) {
            lastScrollBlink = now;
            setTimeout(function () { doBlink(false); }, 240);
          }
        }

        if (speed > 1350 && now - lastFastScrollMsg > 7000) {
          lastFastScrollMsg = now;
          doBlink(true);
          showBubble(pick(FAST_SCROLL_LINES, lastBubbleText), 2200);
        }
      });
    }

    // Peek at clicked option / click vertical coordinate
    function onPointerClick(ev) {
      if (isWelcomeBlocking() || isFree) return;
      if (root.contains(ev.target)) return;
      var y = typeof ev.clientY === "number" ? ev.clientY : window.innerHeight * 0.5;
      var pct = (y / Math.max(1, window.innerHeight)) * 100 - 8;
      setVerticalPercent(pct);
      reveal("click");
      setTimeout(function () { doBlink(true); }, 200);
    }

    // Desktop context-aware hover chatter
    var lastHoverHintAt = 0;
    function onOptionHover(ev) {
      if (isWelcomeBlocking() || window.innerWidth <= 900) return;
      var target = ev.target && ev.target.closest
        ? ev.target.closest(".index-list a, .ritual-btn, .quiet-entry-link, .site-nav a, #copy-email-btn")
        : null;
      if (!target) return;

      if (!isFree) {
        var rect = target.getBoundingClientRect();
        var pct = ((rect.top + rect.height * 0.5) / Math.max(1, window.innerHeight)) * 100 - 8;
        setVerticalPercent(pct);
        reveal("click", 4400);
      }

      var now = Date.now();
      if (now - lastHoverHintAt > 6500 && !isDragging) {
        var key = (target.getAttribute("href") || "") + " " + (target.id || "");
        for (var i = 0; i < HOVER_HINTS.length; i++) {
          if (key.indexOf(HOVER_HINTS[i].match) !== -1) {
            lastHoverHintAt = now;
            doBlink(false);
            showBubble(pick(HOVER_HINTS[i].lines, lastBubbleText), 2100);
            break;
          }
        }
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onPointerClick, true);
    document.addEventListener("mouseover", onOptionHover, true);
    window.addEventListener("resize", function () {
      if (isFree) applyFreeCoords(freeX, freeY);
    });

    // Greeting shortly after entering past the splash screen
    var introDone = false;
    function tryIntroPeek() {
      if (introDone || isWelcomeBlocking()) return;
      introDone = true;
      setVerticalPercent(56);
      setTimeout(function () {
        if (isWelcomeBlocking() || isFree) return;
        reveal("scroll", 4200);
        setTimeout(function () {
          doBlink(true);
          showBubble(timeGreeting(), 2800);
        }, 420);
      }, 650);
    }

    var obs = new MutationObserver(function () {
      if (!isWelcomeBlocking()) tryIntroPeek();
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (!isWelcomeBlocking()) tryIntroPeek();

    scheduleNextBlink();
    scheduleIdleChatter();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
