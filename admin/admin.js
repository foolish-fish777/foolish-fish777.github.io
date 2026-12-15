/* sumiger.me — Unified 3-in-1 Admin Console
 * 1. Visit Analytics (embeds existing func-sumiger-analytics /api/stats?token=...)
 * 2. Forum Moderation (view real author emails + approve/reject/delete)
 * 3. Personal Thoughts CMS (create/edit/delete protected essays)
 */
(function () {
  "use strict";

  var TOKEN_KEY = "sumiger-admin-token";

  function cfg() {
    return window.SUMIGER_CONFIG || {};
  }

  function apiBase() {
    return (cfg().API_BASE || "").replace(/\/+$/, "");
  }

  function statsEndpoint(mode) {
    var base = (cfg().STATS_URL || "https://func-sumiger-analytics.azurewebsites.net/api/stats").replace(/\?.*$/, "");
    return base + "?mode=" + encodeURIComponent(mode || "detail");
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
    var tabStats = document.getElementById("tab-stats");
    var tabForum = document.getElementById("tab-forum");
    var tabLuma = document.getElementById("tab-luma");
    var tabThoughts = document.getElementById("tab-thoughts");
    var lumaUsersStatus = document.getElementById("luma-users-status");
    var lumaUsersList = document.getElementById("luma-users-list");
    var refreshLumaUsersBtn = document.getElementById("refresh-luma-users-btn");

    var statsFrame = document.getElementById("stats-frame");
    var statsDetailBtn = document.getElementById("stats-detail-btn");
    var statsSimpleBtn = document.getElementById("stats-simple-btn");
    var statsRefreshBtn = document.getElementById("stats-refresh-btn");
    var statsStatus = document.getElementById("stats-status");
    var statsMode = "detail";

    var modStatus = document.getElementById("mod-status");
    var modList = document.getElementById("mod-list");
    var refreshPostsBtn = document.getElementById("refresh-posts-btn");
    var filterBtns = document.querySelectorAll("[data-filter]");
    var boardFilterBtns = document.querySelectorAll("[data-board-filter]");
    var currentFilter = "pending";
    var currentBoardFilter = "all";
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

    function loadStats(mode) {
      statsMode = mode || statsMode;
      if (statsDetailBtn && statsSimpleBtn) {
        statsDetailBtn.className = "ritual-btn ritual-btn--sm" + (statsMode === "detail" ? "" : " ritual-btn--ghost");
        statsSimpleBtn.className = "ritual-btn ritual-btn--sm" + (statsMode === "simple" ? "" : " ritual-btn--ghost");
      }
      setStatus(statsStatus, "正在安全加载统计面板…", "is-gold");
      fetch(statsEndpoint(statsMode), {
        method: "GET",
        headers: { "Authorization": "Bearer " + getToken() },
        cache: "no-store"
      })
        .then(function (res) {
          if (res.status === 401 || res.status === 403) throw { code: "UNAUTHORIZED" };
          if (!res.ok) throw { code: "HTTP_" + res.status };
          return res.text();
        })
        .then(function (html) {
          if (statsFrame) statsFrame.srcdoc = html;
          setStatus(statsStatus, "", "");
        })
        .catch(function (err) {
          if (err && err.code === "UNAUTHORIZED") {
            setStatus(statsStatus, "统计口令校验失败，请重新登录。", "is-error");
          } else {
            setStatus(statsStatus, "加载统计页面失败，请稍后重试。", "is-error");
          }
        });
    }

    function enterWorkspace() {
      loginPanel.hidden = true;
      workspace.hidden = false;
      loadStats("detail");
      loadAdminPosts();
      loadLumaUsers();
      loadAdminThoughts();
    }

    function leaveWorkspace() {
      setToken("");
      if (statsFrame) statsFrame.srcdoc = "";
      workspace.hidden = true;
      loginPanel.hidden = false;
    }

    function renderModerationList() {
      modList.innerHTML = "";
      var filtered = allPosts.filter(function (p) {
        var statusOk = currentFilter === "all" || p.status === currentFilter;
        var postBoard = p.board || "forum";
        var boardOk = currentBoardFilter === "all" || postBoard === currentBoardFilter;
        return statusOk && boardOk;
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

        var boardPill = document.createElement("span");
        var isPet = (post.board || "forum") === "pet";
        boardPill.className = "pill " + (isPet ? "pill--approved" : "pill--email");
        boardPill.textContent = isPet ? "桌宠许愿" : "讨论区";

        var badge = document.createElement("span");
        badge.className = "pill pill--" + (post.status || "pending");
        badge.textContent = post.status === "approved" ? "已上线" : (post.status === "rejected" ? "已拒绝" : "待审核");

        var anon = document.createElement("span");
        anon.className = "post-author";
        anon.textContent = post.anon_name || "匿名访客";

        var emailPill = document.createElement("span");
        emailPill.className = "pill pill--email";
        emailPill.textContent = "邮箱：" + (post.email || "(未知)");

        left.appendChild(boardPill);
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
          if (res.status === 404) throw { code: "NOT_DEPLOYED" };
          if (res.status === 401) throw { code: "UNAUTHORIZED" };
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) { setStatus(modStatus, (data && data.error) || "加载失败", "is-error"); return; }
          allPosts = data.posts || [];
          renderModerationList();
        })
        .catch(function (err) {
          if (err && err.code === "UNAUTHORIZED") {
            setStatus(modStatus, "讨论区后端口令不匹配，请确认后端 ADMIN_TOKEN 与当前登录 Token 一致。", "is-error");
          } else {
            setStatus(modStatus, "讨论区后端尚未接通（网站访问统计 Tab 已可正常使用）。部署完讨论区后端并配置 js/config.js 后这里即可审核评论。", "is-gold");
          }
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

    function loadLumaUsers() {
      if (!lumaUsersList) return;
      setStatus(lumaUsersStatus, "正在拉取流光浏览器用户…", "is-gold");
      fetch(apiBase() + "/luma/admin/users", { headers: authHeaders() })
        .then(function (res) {
          if (res.status === 401) throw { code: "UNAUTHORIZED" };
          if (!res.ok) throw { code: "HTTP_" + res.status };
          return res.json();
        })
        .then(function (data) {
          lumaUsersList.innerHTML = "";
          if (!data || !data.ok) {
            setStatus(lumaUsersStatus, (data && data.error) || "加载失败", "is-error");
            return;
          }
          var users = data.users || [];
          if (users.length === 0) {
            setStatus(lumaUsersStatus, "暂无流光浏览器注册用户。", "is-gold");
            return;
          }
          setStatus(lumaUsersStatus, "共 " + users.length + " 位注册用户。", "");
          users.forEach(function (u) {
            var card = document.createElement("article");
            card.className = "post-card";

            var meta = document.createElement("div");
            meta.className = "post-meta";
            var left = document.createElement("div");
            left.style.display = "flex";
            left.style.flexWrap = "wrap";
            left.style.gap = "0.45rem";
            left.style.alignItems = "center";

            var nick = document.createElement("strong");
            nick.className = "post-author";
            nick.textContent = u.nickname || "流光用户";

            var emailPill = document.createElement("span");
            emailPill.className = "pill pill--email";
            emailPill.textContent = u.email || "";

            var platPill = document.createElement("span");
            platPill.className = "pill pill--approved";
            platPill.textContent = (u.platform || "harmonyos") + (u.appVersion ? " v" + u.appVersion : "");

            left.appendChild(nick);
            left.appendChild(emailPill);
            left.appendChild(platPill);

            var time = document.createElement("time");
            time.textContent = "最近活跃：" + fmtTime(u.lastActiveAt || u.createdAt);
            meta.appendChild(left);
            meta.appendChild(time);

            var info = document.createElement("p");
            info.className = "post-content";
            info.style.margin = "0.6rem 0 0.85rem";
            var p = u.prefs || {};
            info.textContent =
              "注册时间：" + fmtTime(u.createdAt) +
              " · 云端书签：" + (u.bookmarksCount || 0) + " 条" +
              " · 同步次数：" + (u.syncCount || 0) +
              " · 偏好：" + (p.region || "domestic") + " / " + (p.engineId || "default") +
              (p.darkMode ? " / 深色模式" : "");

            var actions = document.createElement("div");
            actions.className = "btn-row";
            var delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "ritual-btn ritual-btn--danger ritual-btn--sm";
            delBtn.textContent = "删除该用户数据";
            delBtn.addEventListener("click", function () {
              if (!window.confirm("确定彻底删除用户 " + (u.email || u.uid) + " 的云端数据吗？")) return;
              fetch(apiBase() + "/luma/admin/users/" + encodeURIComponent(u.uid), {
                method: "DELETE",
                headers: authHeaders()
              }).then(function () { loadLumaUsers(); });
            });
            actions.appendChild(delBtn);

            card.appendChild(meta);
            card.appendChild(info);
            card.appendChild(actions);
            lumaUsersList.appendChild(card);
          });
        })
        .catch(function (err) {
          if (err && err.code === "UNAUTHORIZED") {
            setStatus(lumaUsersStatus, "后台 Token 校验失败。", "is-error");
          } else {
            setStatus(lumaUsersStatus, "流光云后台暂未连接，请稍后重试。", "is-gold");
          }
        });
    }

    function loadAdminThoughts() {
      fetch(apiBase() + "/thoughts/admin/articles", { headers: authHeaders() })
        .then(function (res) {
          if (!res.ok) throw new Error("unavailable");
          return res.json();
        })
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
        .catch(function () {
          thoughtsListEl.innerHTML = "";
          var p = document.createElement("p");
          p.className = "status-msg";
          p.textContent = "后端尚未接通，部署完成后这里会列出已保存的文章。";
          thoughtsListEl.appendChild(p);
        });
    }

    loginForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var tok = (tokenInput.value || "").trim();
      if (!tok) return;
      setStatus(loginStatus, "正在验证口令…", "is-gold");

      // Validate against forum/admin if live; if forum backend isn't deployed yet (404/CORS),
      // still enter the unified console so the embedded /api/stats tab works immediately.
      fetch(apiBase() + "/forum/admin/posts", {
        headers: { Authorization: "Bearer " + tok }
      })
        .then(function (res) {
          if (res.status === 401) throw { code: "BAD_TOKEN" };
          return true;
        })
        .catch(function (err) {
          if (err && err.code === "BAD_TOKEN") throw err;
          return true; // Forum backend not yet deployed; allow entry for /api/stats
        })
        .then(function () {
          setToken(tok);
          tokenInput.value = "";
          setStatus(loginStatus, "", "");
          enterWorkspace();
        })
        .catch(function () {
          setStatus(loginStatus, "口令错误。", "is-error");
        });
    });

    logoutBtn.addEventListener("click", leaveWorkspace);

    if (statsDetailBtn) statsDetailBtn.addEventListener("click", function () { loadStats("detail"); });
    if (statsSimpleBtn) statsSimpleBtn.addEventListener("click", function () { loadStats("simple"); });
    if (statsRefreshBtn) statsRefreshBtn.addEventListener("click", function () { loadStats(statsMode); });

    tabBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        tabBtns.forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        var tab = btn.getAttribute("data-tab");
        tabStats.hidden = tab !== "stats";
        tabForum.hidden = tab !== "forum";
        if (tabLuma) tabLuma.hidden = tab !== "luma";
        tabThoughts.hidden = tab !== "thoughts";
      });
    });

    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentFilter = btn.getAttribute("data-filter") || "pending";
        renderModerationList();
      });
    });

    boardFilterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentBoardFilter = btn.getAttribute("data-board-filter") || "all";
        boardFilterBtns.forEach(function (b) {
          var active = b === btn;
          b.className = "ritual-btn ritual-btn--sm" + (active ? "" : " ritual-btn--ghost");
        });
        renderModerationList();
      });
    });

    refreshPostsBtn.addEventListener("click", loadAdminPosts);
    if (refreshLumaUsersBtn) refreshLumaUsersBtn.addEventListener("click", loadLumaUsers);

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
        .catch(function () { setStatus(artStatus, "后端尚未接通，保存失败。", "is-error"); });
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
