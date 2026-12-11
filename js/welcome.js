/* Welcome threshold ritual — once per browser-tab session.
 * Postmodern Individualism × Romanticism × Mysticism. */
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
        '<svg class="welcome-sigil" viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<circle cx="210" cy="210" r="196" stroke="currentColor" stroke-opacity="0.16" stroke-width="0.8" stroke-dasharray="2 8"/>' +
          '<circle cx="210" cy="210" r="154" stroke="currentColor" stroke-opacity="0.24" stroke-width="0.8"/>' +
          '<ellipse cx="210" cy="210" rx="154" ry="56" transform="rotate(-24 210 210)" stroke="currentColor" stroke-opacity="0.22" stroke-width="0.8"/>' +
          '<ellipse cx="210" cy="210" rx="154" ry="56" transform="rotate(24 210 210)" stroke="currentColor" stroke-opacity="0.15" stroke-width="0.8"/>' +
          '<polygon points="210,36 226,194 384,210 226,226 210,384 194,226 36,210 194,194" stroke="currentColor" stroke-opacity="0.14" stroke-width="0.8"/>' +
          '<circle cx="210" cy="210" r="4.5" fill="currentColor" fill-opacity="0.72"/>' +
        "</svg>" +
      "</div>" +
      '<div class="welcome-inner">' +
        '<p class="welcome-eyebrow" lang="en">SUMIGER &middot; NOCTURNE ARCHIVE &middot; &#9789; &#10022; &#9790;</p>' +
        '<h2 id="welcome-title" class="welcome-title" data-i18n="welcome_title">独行者的星图与回声</h2>' +
        '<p class="welcome-text" data-i18n-html="welcome_poem">秩序之外，仍有未被命名的星轨。<br>我以代码铸造器物，以缄默安放偏见，<br>倘若你恰好途经这座孤岛——<br>请携一缕微光，步入夜色。</p>' +
        '<button type="button" class="welcome-enter"><span class="welcome-enter-glyph" aria-hidden="true">&#10022;</span><span data-i18n="welcome_enter">步入夜色</span></button>' +
        '<p class="welcome-hint" lang="en">PRESS ESC OR CLICK TO CROSS THE THRESHOLD</p>' +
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
