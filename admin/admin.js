/* sumiger.me — Private Admin Console (Forum Moderation + Personal Thoughts CMS) */
(function () {
  "use strict";

  var TOKEN_KEY = "sumiger-admin-token";

  function apiBase() {
    var cfg = window.SUMIGER_CONFIG || {};
    return (cfg.API_BASE || "").replace(/\/+$/, "");
  }

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }

  function setToken(tok) {
    try {
      if (tok) sessionStorage.setItem(TOKEN_KEY, tok);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  function setStatus(el, msg, cls) {
    if (!el) return;
    el.textContent = msg || "";
    el.className = "status-msg" + (cls ? " " + cls : "");
  }

  function fmtTime(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return new Intl.DateTimeFormat("zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hour12: false
      }).format(d);
    } catch (e) { return iso; }
  }

  function init() {
    var loginPanel = document.getElementById("admin-login-panel");
    var workspace = document.getElementById("admin-workspace");
    var loginForm = document.getElementById("admin-login-form");
    var tokenInput = document.getElementById("admin-token-input");
    var loginStatus = document.getElementById("admin-login-status");
    var logoutBtn = document.getElementById("admin-logout-btn");

    var tabBtns = document.querySelectorAll(".tab-btn");
    var tabForum = document.getElementById("tab-forum");
    var tabThoughts = document.getElementById("tab-thoughts");

    var modStatus = document.getElementById("mod-status");
    var modList = document.getElementById("mod-list");
    var refreshPostsBtn = document.getElementById("refresh-posts-btn");
    var filterBtns = document.querySelectorAll("[data-filter]");
    var currentFilter = "pending";
    var allPosts = [];

    var editorForm = document.getElementById("thought-editor-form");
    var slugInput = document.getElementById("art-slug");
    var titleInput = document.getElementById("art-title");
    var subtitleInput = document.getElementById("art-subtitle");
    var contentInput = document.getElementById("art-content");
    var resetBtn = document.getElementById("art-reset-btn");
    var artStatus = document.getElementById("art-status");
    var thoughtsListEl = document.getElementById("admin-thoughts-list");

    function authHeaders() {
      return {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + getToken()
      };
    }

    function enterWorkspace() {
      loginPanel.hidden = true;
      workspace.hidden = false;
      loadAdminPosts();
      loadAdminThoughts();
    }

    function leaveWorkspace() {
      setToken("");
      workspace.hidden = true;
      loginPanel.hidden = false;
    }

    function renderModerationList() {
      modList.innerHTML = "";
      var filtered = allPosts.filter(function (p) {
        return currentFilter === "all" || p.status === currentFilter;
      });
      if (filtered.length === 0) {
        setStatus(modStatus, "当前筛选条件下没有评论。", "is-gold");
        return;
      }
      setStatus(modStatus, "共 " + filtered.length + " 条记录。", "");

      filtered.forEach(function (post) {
        var card = document.createElement("article");
        card.className = "post-card";

        var meta = document.createElement("div");
        meta.className = "post-meta";

        var left = document.createElement("div");
        left.style.display = "flex";
        left.style.flexWrap = "wrap";
        left.style.gap = "0.45rem";
        left.style.alignItems = "center";

        var badge = document.createElement("span");
        badge.className = "pill pill--" + (post.status || "pending");
        badge.textContent = post.status === "approved" ? "已上线" : (post.status === "rejected" ? "已拒绝" : "待审核");

        var anon = document.createElement("span");
        anon.className = "post-author";
        anon.textContent = post.anon_name || "匿名访客";

        var emailPill = document.createElement("span");
        emailPill.className = "pill pill--email";
        emailPill.textContent = "邮箱：" + (post.email || "(未知)");

        left.appendChild(badge);
        left.appendChild(anon);
        left.appendChild(emailPill);

        var time = document.createElement("time");
        time.textContent = fmtTime(post.created_at);

        meta.appendChild(left);
        meta.appendChild(time);

        var body = document.createElement("p");
        body.className = "post-content";
        body.style.margin = "0.75rem 0 1rem";
        body.textContent = post.content || "";

        var actions = document.createElement("div");
        actions.className = "btn-row";

        if (post.status !== "approved") {
          var approveBtn = document.createElement("button");
          approveBtn.type = "button";
          approveBtn.className = "ritual-btn ritual-btn--sm";
          approveBtn.textContent = "通过上线";
          approveBtn.addEventListener("click", function () { moderatePost(post.id, "approve"); });
          actions.appendChild(approveBtn);
        }

        if (post.status !== "rejected") {
          var rejectBtn = document.createElement("button");
          rejectBtn.type = "button";
          rejectBtn.className = "ritual-btn ritual-btn--ghost ritual-btn--sm";
          rejectBtn.textContent = post.status === "approved" ? "撤回下线" : "拒绝";
          rejectBtn.addEventListener("click", function () { moderatePost(post.id, "reject"); });
          actions.appendChild(rejectBtn);
        }

        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "ritual-btn ritual-btn--danger ritual-btn--sm";
        delBtn.textContent = "彻底删除";
        delBtn.addEventListener("click", function () {
          if (window.confirm("确定彻底删除这条评论吗？")) deletePost(post.id);
        });
        actions.appendChild(delBtn);

        card.appendChild(meta);
        card.appendChild(body);
        card.appendChild(actions);
        modList.appendChild(card);
      });
    }

    function loadAdminPosts() {
      setStatus(modStatus, "正在拉取评论队列…", "is-gold");
      fetch(apiBase() + "/forum/admin/posts", { headers: authHeaders() })
        .then(function (res) {
          if (res.status === 401) { leaveWorkspace(); setStatus(loginStatus, "口令失效或不正确。", "is-error"); return null; }
          return res.json();
        })
        .then(function (data) {
          if (!data) return;
          if (!data.ok) { setStatus(modStatus, data.error || "加载失败", "is-error"); return; }
          allPosts = data.posts || [];
          renderModerationList();
        })
        .catch(function () {
          setStatus(modStatus, "无法连接 Azure 后端。", "is-error");
        });
    }

    function moderatePost(id, action) {
      fetch(apiBase() + "/forum/admin/posts/" + encodeURIComponent(id) + "/moderate", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action: action })
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) loadAdminPosts();
          else setStatus(modStatus, (data && data.error) || "操作失败", "is-error");
        })
        .catch(function () { setStatus(modStatus, "操作失败", "is-error"); });
    }

    function deletePost(id) {
      fetch(apiBase() + "/forum/admin/posts/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: authHeaders()
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) loadAdminPosts();
          else setStatus(modStatus, (data && data.error) || "删除失败", "is-error");
        })
        .catch(function () { setStatus(modStatus, "删除失败", "is-error"); });
    }

    function loadAdminThoughts() {
      fetch(apiBase() + "/thoughts/admin/articles", { headers: authHeaders() })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          thoughtsListEl.innerHTML = "";
          if (!data || !data.ok || !Array.isArray(data.articles)) return;
          if (data.articles.length === 0) {
            var p = document.createElement("p");
            p.className = "status-msg";
            p.textContent = "暂无文章。";
            thoughtsListEl.appendChild(p);
            return;
          }
          data.articles.forEach(function (art) {
            var card = document.createElement("div");
            card.className = "post-card";
            var meta = document.createElement("div");
            meta.className = "post-meta";
            var t = document.createElement("strong");
            t.className = "post-author";
            t.textContent = art.title + " (" + art.slug + ")";
            var dt = document.createElement("span");
            dt.textContent = fmtTime(art.updated_at || art.created_at);
            meta.appendChild(t);
            meta.appendChild(dt);

            var btns = document.createElement("div");
            btns.className = "btn-row";
            var editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "ritual-btn ritual-btn--ghost ritual-btn--sm";
            editBtn.textContent = "载入编辑";
            editBtn.addEventListener("click", function () {
              slugInput.value = art.slug || "";
              titleInput.value = art.title || "";
              subtitleInput.value = art.subtitle || "";
              contentInput.value = art.content || "";
              window.scrollTo({ top: 0, behavior: "smooth" });
            });

            var delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "ritual-btn ritual-btn--danger ritual-btn--sm";
            delBtn.textContent = "删除";
            delBtn.addEventListener("click", function () {
              if (!window.confirm("确定删除文章《" + art.title + "》吗？")) return;
              fetch(apiBase() + "/thoughts/admin/articles/" + encodeURIComponent(art.slug), {
                method: "DELETE",
                headers: authHeaders()
              }).then(function () { loadAdminThoughts(); });
            });

            btns.appendChild(editBtn);
            btns.appendChild(delBtn);
            card.appendChild(meta);
            card.appendChild(btns);
            thoughtsListEl.appendChild(card);
          });
        })
        .catch(function () {});
    }

    loginForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var tok = (tokenInput.value || "").trim();
      if (!tok) return;
      setStatus(loginStatus, "正在验证管理员口令…", "is-gold");
      fetch(apiBase() + "/forum/admin/posts", {
        headers: { Authorization: "Bearer " + tok }
      })
        .then(function (res) {
          if (res.status === 404) throw { code: "NOT_DEPLOYED" };
          if (res.status === 401) throw { code: "BAD_TOKEN" };
          return res.json();
        })
        .then(function (data) {
          if (data && data.ok) {
            setToken(tok);
            tokenInput.value = "";
            setStatus(loginStatus, "", "");
            enterWorkspace();
          } else {
            setStatus(loginStatus, "口令验证失败。", "is-error");
          }
        })
        .catch(function (err) {
          if (err && err.code === "BAD_TOKEN") setStatus(loginStatus, "管理员口令错误。", "is-error");
          else if (err && err.code === "NOT_DEPLOYED") setStatus(loginStatus, "Azure 后端接口尚未部署。", "is-error");
          else setStatus(loginStatus, "无法连接后端，请确认 Azure Functions 已部署。", "is-error");
        });
    });

    logoutBtn.addEventListener("click", leaveWorkspace);

    tabBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        tabBtns.forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        var tab = btn.getAttribute("data-tab");
        tabForum.hidden = tab !== "forum";
        tabThoughts.hidden = tab !== "thoughts";
      });
    });

    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentFilter = btn.getAttribute("data-filter") || "pending";
        renderModerationList();
      });
    });

    refreshPostsBtn.addEventListener("click", loadAdminPosts);

    editorForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var payload = {
        slug: (slugInput.value || "").trim(),
        title: (titleInput.value || "").trim(),
        subtitle: (subtitleInput.value || "").trim(),
        content: (contentInput.value || "").trim()
      };
      setStatus(artStatus, "正在保存…", "is-gold");
      fetch(apiBase() + "/thoughts/admin/articles", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload)
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.ok) {
            setStatus(artStatus, "保存成功！通过验证的访客现在即可阅读此文。", "is-ok");
            loadAdminThoughts();
          } else {
            setStatus(artStatus, (data && data.error) || "保存失败。", "is-error");
          }
        })
        .catch(function () { setStatus(artStatus, "网络错误，保存失败。", "is-error"); });
    });

    resetBtn.addEventListener("click", function () {
      slugInput.value = "";
      titleInput.value = "";
      subtitleInput.value = "";
      contentInput.value = "";
      setStatus(artStatus, "", "");
    });

    if (getToken()) enterWorkspace();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
