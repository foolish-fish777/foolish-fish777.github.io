/* sumiger.me — Author's Personal Thoughts (server-verified chamber).
 *
 * The verification answer is NEVER stored in this repo or client code.
 * Verification & article delivery happen via the Azure Functions backend:
 *   POST /api/thoughts/verify          -> { ok: true, token }
 *   GET  /api/thoughts/articles        -> { ok: true, articles: [...] }
 *   GET  /api/thoughts/articles/:slug  -> { ok: true, article: {...} }
 */
(function () {
  "use strict";

  var TOKEN_KEY = "sumiger-thoughts-token";

  function apiBase() {
    var cfg = window.SUMIGER_CONFIG || {};
    return (cfg.API_BASE || "").replace(/\/+$/, "");
  }

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function setToken(tok) {
    try {
      if (tok) sessionStorage.setItem(TOKEN_KEY, tok);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  function setStatus(el, text, cls) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "status-msg" + (cls ? " " + cls : "");
  }

  function formatDate(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toISOString().slice(0, 10);
    } catch (e) {
      return iso;
    }
  }

  function initVerify() {
    var form = document.getElementById("verify-form");
    var input = document.getElementById("verify-answer");
    var submit = document.getElementById("verify-submit");
    var status = document.getElementById("verify-status");
    var toggle = document.getElementById("toggle-answer-btn");

    // If already verified in this tab session, enter directly
    if (getToken()) {
      window.location.replace("../");
      return;
    }

    if (toggle && input) {
      toggle.addEventListener("click", function () {
        var hidden = input.type === "password";
        input.type = hidden ? "text" : "password";
        toggle.textContent = hidden ? "隐藏" : "显示";
      });
    }

    if (!form) return;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var answer = (input.value || "").trim();
      if (!answer) {
        setStatus(status, "请输入答案。", "is-error");
        return;
      }
      var base = apiBase();
      if (!base) {
        setStatus(status, "Azure 后端地址尚未配置。", "is-error");
        return;
      }
      submit.disabled = true;
      setStatus(status, "正在核验密匙…", "is-gold");

      fetch(base + "/thoughts/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: answer })
      })
        .then(function (res) {
          if (res.status === 404) {
            throw { code: "NOT_DEPLOYED" };
          }
          return res.json().then(function (data) {
            return { status: res.status, data: data };
          });
        })
        .then(function (r) {
          if (r.status === 200 && r.data && r.data.ok && r.data.token) {
            setToken(r.data.token);
            setStatus(status, "验证通过，正在推开密室之门…", "is-ok");
            window.location.href = "../";
            return;
          }
          if (r.status === 429) {
            setStatus(status, "尝试次数过多，请稍后再试。", "is-error");
          } else if (r.status === 401 || r.status === 403) {
            setStatus(status, "答案不对，密门未启。", "is-error");
          } else {
            setStatus(status, (r.data && r.data.error) || "验证服务暂不可用。", "is-error");
          }
          submit.disabled = false;
        })
        .catch(function (err) {
          if (err && err.code === "NOT_DEPLOYED") {
            setStatus(status, "后端验证接口尚未部署到 Azure Functions，请先按仓库内 backend/azure-functions/README.md 部署。", "is-error");
          } else {
            setStatus(status, "无法连接到验证后端，请稍后再试或确认 Azure Functions 已部署。", "is-error");
          }
          submit.disabled = false;
        });
    });
  }

  function initList() {
    var tok = getToken();
    if (!tok) {
      window.location.replace("verify/");
      return;
    }
    var listEl = document.getElementById("thoughts-list");
    var status = document.getElementById("thoughts-status");
    var logoutBtn = document.getElementById("thoughts-logout");

    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        setToken("");
        window.location.href = "verify/";
      });
    }

    var base = apiBase();
    fetch(base + "/thoughts/articles", {
      headers: { Authorization: "Bearer " + tok }
    })
      .then(function (res) {
        if (res.status === 401) {
          setToken("");
          window.location.replace("verify/");
          return null;
        }
        return res.json();
      })
      .then(function (data) {
        if (!data) return;
        if (!data.ok || !Array.isArray(data.articles)) {
          setStatus(status, "加载文章列表失败。", "is-error");
          return;
        }
        var items = data.articles;
        if (items.length === 0) {
          setStatus(status, "密室中暂时还没有收录文章。作者可前往「作者写作后台」发布第一篇。", "is-gold");
          return;
        }
        setStatus(status, "", "");
        listEl.innerHTML = "";
        items.forEach(function (item, idx) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = "article/?slug=" + encodeURIComponent(item.slug);

          var left = document.createElement("span");
          left.className = "item-left";

          var num = document.createElement("span");
          num.className = "item-num";
          num.textContent = String(idx + 1).padStart(2, "0");

          var title = document.createElement("span");
          title.className = "item-title";
          title.textContent = item.title;

          left.appendChild(num);
          left.appendChild(title);

          var right = document.createElement("span");
          right.className = "item-note";
          var dateSpan = document.createElement("span");
          dateSpan.textContent = formatDate(item.updated_at || item.created_at);
          var arrow = document.createElement("span");
          arrow.className = "item-arrow";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "\u2192";
          right.appendChild(dateSpan);
          right.appendChild(arrow);

          a.appendChild(left);
          a.appendChild(right);
          li.appendChild(a);
          listEl.appendChild(li);
        });
      })
      .catch(function () {
        setStatus(status, "无法连接后端，请稍后再试。", "is-error");
      });
  }

  function initArticle() {
    var tok = getToken();
    if (!tok) {
      window.location.replace("../verify/");
      return;
    }
    var params = new URLSearchParams(window.location.search);
    var slug = (params.get("slug") || "").trim();
    var titleEl = document.getElementById("article-title");
    var metaEl = document.getElementById("article-meta");
    var statusEl = document.getElementById("article-status");
    var bodyEl = document.getElementById("article-body");

    if (!slug) {
      titleEl.textContent = "未指定文章";
      setStatus(statusEl, "请从看法列表选择一篇文章进入。", "is-error");
      return;
    }

    fetch(apiBase() + "/thoughts/articles/" + encodeURIComponent(slug), {
      headers: { Authorization: "Bearer " + tok }
    })
      .then(function (res) {
        if (res.status === 401) {
          setToken("");
          window.location.replace("../verify/");
          return null;
        }
        if (res.status === 404) {
          titleEl.textContent = "文章不存在";
          setStatus(statusEl, "没有找到这篇手记。", "is-error");
          return null;
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.ok || !data.article) return;
        var art = data.article;
        document.title = art.title + " — Sumiger";
        titleEl.textContent = art.title;
        metaEl.textContent = "";
        var dSpan = document.createElement("span");
        dSpan.textContent = formatDate(art.updated_at || art.created_at);
        metaEl.appendChild(dSpan);
        if (art.subtitle) {
          var sSpan = document.createElement("span");
          sSpan.textContent = art.subtitle;
          metaEl.appendChild(sSpan);
        }
        setStatus(statusEl, "", "");
        bodyEl.textContent = art.content || "";
      })
      .catch(function () {
        titleEl.textContent = "加载失败";
        setStatus(statusEl, "无法连接后端，请稍后再试。", "is-error");
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-thoughts-page");
    if (page === "verify") initVerify();
    else if (page === "list") initList();
    else if (page === "article") initArticle();
  });
})();
