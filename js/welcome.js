/* Welcome overlay, once per browser-tab session.
   The inscription stays in Chinese in every language; only the title
   and the Enter button are translated (data-i18n). */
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
      '<div class="welcome-inner">' +
        '<h2 id="welcome-title" class="welcome-title" data-i18n="welcome_title">欢迎您的访问</h2>' +
        '<p class="welcome-text" lang="zh-CN">世界很大，我们很小。<br>我们都不过是世界的过客，<br>如同蜉蝣之于天地，<br>我们能做的，<br>就是在有限的时间里，<br>留下我们的痕迹，告诉世界我们来过</p>' +
        '<button type="button" class="welcome-enter" data-i18n="welcome_enter">进入</button>' +
      "</div>";

    function dismiss() {
      markSeen();
      var nodes = document.body.children;
      for (var i = 0; i < nodes.length; i++) nodes[i].removeAttribute("inert");
      if (modal.parentNode) modal.parentNode.removeChild(modal);
      clearGate();
      var main = document.getElementById("main");
      if (main && main.focus) main.focus({ preventScroll: true });
    }

    document.body.appendChild(modal);
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] !== modal) kids[i].setAttribute("inert", "");
    }
    document.documentElement.classList.add("welcome-open");
    document.documentElement.classList.remove("welcome-pending");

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
