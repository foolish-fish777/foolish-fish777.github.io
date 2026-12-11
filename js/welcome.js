/* Minimal splash screen — Classic Windows Bliss + surreal AI kitten.
 * Ultra-minimal copy so the image takes center stage. */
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
      '<div class="welcome-dock">' +
        '<h2 id="welcome-title" class="welcome-title" data-i18n="welcome_title">Sumiger</h2>' +
        '<button type="button" class="welcome-enter" data-i18n="welcome_enter">进入</button>' +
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
