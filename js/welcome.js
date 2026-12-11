/* Dreamcore welcome overlay — once per browser-tab session.
 * Quiet, slightly absurd, weirdly cozy for an introvert. */
(function () {
  var KEY = "sumiger-welcome";

  function seen() {
    try {
      return sessionStorage.getItem(KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function markSeen() {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch (e) {}
  }

  function clearGate() {
    document.documentElement.classList.remove("welcome-pending");
    document.documentElement.classList.remove("welcome-open");
  }

  if (seen()) {
    clearGate();
    return;
  }

  document.documentElement.classList.add("welcome-pending");

  function open() {
    try {
      mount();
    } catch (e) {
      clearGate();
    }
  }

  function mount() {
    if (!document.body || seen()) {
      clearGate();
      return;
    }
    var modal = document.createElement("div");
    modal.className = "welcome-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "welcome-title");
    modal.innerHTML =
      '<div class="welcome-backdrop" aria-hidden="true">' +
        '<svg class="welcome-dream-art" viewBox="0 0 360 360" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<ellipse cx="180" cy="180" rx="152" ry="112" fill="rgba(255,255,255,0.45)" stroke="rgba(76,100,184,0.22)" stroke-dasharray="5 7"/>' +
          '<path d="M98 205 C98 158 134 128 180 128 C226 128 262 158 262 205 L262 248 L98 248 Z" fill="rgba(205,222,246,0.55)" stroke="rgba(76,100,184,0.28)" stroke-width="1.4"/>' +
          '<circle cx="180" cy="176" r="24" fill="rgba(255,248,214,0.85)" stroke="rgba(196,138,166,0.42)"/>' +
          '<path d="M62 248 H298" stroke="rgba(76,100,184,0.26)" stroke-dasharray="3 5"/>' +
        "</svg>" +
      "</div>" +
      '<div class="welcome-inner">' +
        '<div class="welcome-card">' +
          '<p class="welcome-eyebrow" data-i18n="welcome_eyebrow">梦境缓存中 · 下午四点半</p>' +
          '<h2 id="welcome-title" class="welcome-title" data-i18n="welcome_title">你好像不小心点进来了</h2>' +
          '<p class="welcome-text" data-i18n-html="welcome_poem">这里是一个有点社恐的人随便搭的小房间。<br>外面走廊的灯有点闪，不过里面还算安静。<br>不用打招呼，随便逛逛就行。</p>' +
          '<button type="button" class="welcome-enter"><span data-i18n="welcome_enter">推门进去</span></button>' +
          '<p class="welcome-hint">（按 Esc 也可以直接溜进去）</p>' +
        "</div>" +
      "</div>";

    function dismiss() {
      if (modal.classList.contains("is-leaving")) return;
      markSeen();
      modal.classList.add("is-leaving");
      setTimeout(function () {
        var nodes = document.body.children;
        for (var i = 0; i < nodes.length; i++) nodes[i].removeAttribute("inert");
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        clearGate();
        var main = document.getElementById("main");
        if (main && main.focus) main.focus({ preventScroll: true });
      }, 320);
    }

    document.body.appendChild(modal);
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] !== modal) kids[i].setAttribute("inert", "");
    }
    document.documentElement.classList.add("welcome-open");
    document.documentElement.classList.remove("welcome-pending");

    if (window.SumigerI18n && typeof window.SumigerI18n.reapply === "function") {
      window.SumigerI18n.reapply();
    }

    var btn = modal.querySelector(".welcome-enter");
    btn.addEventListener("click", dismiss);
    modal.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        dismiss();
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        btn.focus();
      }
    });
    btn.focus({ preventScroll: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", open);
  } else {
    open();
  }
})();
