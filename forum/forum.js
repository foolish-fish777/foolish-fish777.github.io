/* sumiger.me — Forum Frontend v2 (Email OTP Registration + Anonymous Display + Moderation Queue)
 *
 * Rules:
 *   1. Visitor registers/verifies via 6-digit email verification code sent from MAXscheduleMAX@gmail.com.
 *   2. Public frontend displays ONLY the anonymous handle (e.g. 匿影 · #419); emails are NEVER shown publicly.
 *   3. Submitted comments enter the moderation queue (status = "pending") and appear publicly only after approval.
 *   4. No region gate (open everywhere).
 *   5. All user-generated text is rendered with textContent only (XSS-safe).
 */
(function () {
  "use strict";

  var SESSION_KEY = "sumiger-forum-session-v2";

  function currentBoard() {
    var b = (document.body && document.body.getAttribute("data-forum-board")) || "forum";
    return b === "pet" ? "pet" : "forum";
  }

  function apiBase() {
    var cfg = window.SUMIGER_CONFIG || {};
    return (cfg.API_BASE || "").replace(/\/+$/, "");
  }

  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data && data.token && data.anonName) return data;
    } catch (e) {}
    return null;
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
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
    } catch (e) {
      return iso;
    }
  }

  function renderPost(post) {
    var card = document.createElement("article");
    card.className = "post-card";

    var meta = document.createElement("div");
    meta.className = "post-meta";

    var author = document.createElement("span");
    author.className = "post-author";
    author.textContent = post.anon_name || "匿名访客";

    var time = document.createElement("time");
    time.textContent = fmtTime(post.created_at);

    meta.appendChild(author);
    meta.appendChild(time);

    var body = document.createElement("p");
    body.className = "post-content";
    body.textContent = post.content || "";

    card.appendChild(meta);
    card.appendChild(body);
    return card;
  }

  function init() {
    var offlineNote = document.getElementById("offline-note");
    var authSection = document.getElementById("auth-section");
    var composeSection = document.getElementById("compose-section");
    var sendCodeForm = document.getElementById("send-code-form");
    var verifyCodeForm = document.getElementById("verify-code-form");
    var emailInput = document.getElementById("auth-email");
    var codeInput = document.getElementById("auth-code");
    var sendCodeBtn = document.getElementById("send-code-btn");
    var verifyCodeBtn = document.getElementById("verify-code-btn");
    var authStatus = document.getElementById("auth-status");

    var anonNameEl = document.getElementById("anon-name");
    var logoutBtn = document.getElementById("forum-logout-btn");
    var postForm = document.getElementById("post-form");
    var postText = document.getElementById("post-text");
    var postBtn = document.getElementById("post-btn");
    var postStatus = document.getElementById("post-status");

    var listStatus = document.getElementById("list-status");
    var postList = document.getElementById("post-list");
    var emptyNote = document.getElementById("empty-note");

    var pendingEmail = "";
    var cooldownTimer = 0;

    function syncAuthUI() {
      var sess = loadSession();
      if (sess) {
        authSection.hidden = true;
        composeSection.hidden = false;
        anonNameEl.textContent = sess.anonName;
      } else {
        authSection.hidden = false;
        composeSection.hidden = true;
      }
    }

    function startCooldown(seconds) {
      var left = seconds;
      sendCodeBtn.disabled = true;
      sendCodeBtn.textContent = left + "s 后重发";
      clearInterval(cooldownTimer);
      cooldownTimer = setInterval(function () {
        left--;
        if (left <= 0) {
          clearInterval(cooldownTimer);
          sendCodeBtn.disabled = false;
          sendCodeBtn.textContent = "发送验证码";
        } else {
          sendCodeBtn.textContent = left + "s 后重发";
        }
      }, 1000);
    }

    function loadPosts() {
      var base = apiBase();
      if (!base) {
        offlineNote.hidden = false;
        setStatus(listStatus, "", "");
        return;
      }
      var board = currentBoard();
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : 0;
      fetch(base + "/forum/posts?board=" + encodeURIComponent(board), ctrl ? { signal: ctrl.signal } : undefined)
        .then(function (res) {
          if (timer) clearTimeout(timer);
          if (res.status === 404) throw { code: "NOT_DEPLOYED" };
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok || !Array.isArray(data.posts)) {
            setStatus(listStatus, "加载失败，请稍后再试。", "is-error");
            return;
          }
          offlineNote.hidden = true;
          setStatus(listStatus, "", "");
          postList.innerHTML = "";
          if (data.posts.length === 0) {
            emptyNote.hidden = false;
            return;
          }
          emptyNote.hidden = true;
          data.posts.forEach(function (p) {
            postList.appendChild(renderPost(p));
          });
        })
        .catch(function () {
          if (timer) clearTimeout(timer);
          offlineNote.hidden = false;
          setStatus(listStatus, "", "");
        });
    }

    sendCodeForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = (emailInput.value || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setStatus(authStatus, "请输入有效的邮箱地址。", "is-error");
        return;
      }
      sendCodeBtn.disabled = true;
      setStatus(authStatus, "正在通过 MAXscheduleMAX@gmail.com 发送验证码…", "is-gold");

      fetch(apiBase() + "/forum/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email })
      })
        .then(function (res) {
          if (res.status === 404) throw { code: "NOT_DEPLOYED" };
          return res.json().then(function (d) { return { status: res.status, data: d }; });
        })
        .then(function (r) {
          if (r.status === 200 && r.data && r.data.ok) {
            pendingEmail = email;
            verifyCodeForm.hidden = false;
            codeInput.focus();
            startCooldown(60);
            setStatus(authStatus, "验证码已发送至 " + email + "（10 分钟内有效，如未收到请检查垃圾邮件箱）。", "is-ok");
            return;
          }
          sendCodeBtn.disabled = false;
          if (r.status === 429) {
            setStatus(authStatus, "发送过于频繁，请稍候再试。", "is-error");
          } else {
            setStatus(authStatus, (r.data && r.data.error) || "发送验证码失败，请稍后再试。", "is-error");
          }
        })
        .catch(function (err) {
          sendCodeBtn.disabled = false;
          if (err && err.code === "NOT_DEPLOYED") {
            offlineNote.hidden = false;
            setStatus(authStatus, "留言后端服务暂时不可用，请稍后再试。", "is-error");
          } else {
            setStatus(authStatus, "网络错误，暂时无法发送验证码。", "is-error");
          }
        });
    });

    verifyCodeForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = (pendingEmail || emailInput.value || "").trim().toLowerCase();
      var code = (codeInput.value || "").trim();
      if (!/^\d{6}$/.test(code)) {
        setStatus(authStatus, "请输入 6 位数字验证码。", "is-error");
        return;
      }
      verifyCodeBtn.disabled = true;
      setStatus(authStatus, "正在校验验证码…", "is-gold");

      fetch(apiBase() + "/forum/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, code: code })
      })
        .then(function (res) {
          return res.json().then(function (d) { return { status: res.status, data: d }; });
        })
        .then(function (r) {
          verifyCodeBtn.disabled = false;
          if (r.status === 200 && r.data && r.data.ok && r.data.token) {
            saveSession({ token: r.data.token, anonName: r.data.anon_name });
            codeInput.value = "";
            setStatus(authStatus, "", "");
            syncAuthUI();
            return;
          }
          setStatus(authStatus, (r.data && r.data.error) || "验证码错误或已过期。", "is-error");
        })
        .catch(function () {
          verifyCodeBtn.disabled = false;
          setStatus(authStatus, "验证失败，请稍后再试。", "is-error");
        });
    });

    logoutBtn.addEventListener("click", function () {
      saveSession(null);
      verifyCodeForm.hidden = true;
      setStatus(postStatus, "", "");
      syncAuthUI();
    });

    postForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var sess = loadSession();
      if (!sess) {
        syncAuthUI();
        return;
      }
      var content = (postText.value || "").trim();
      if (!content) {
        setStatus(postStatus, "请先写下你的意见。", "is-error");
        return;
      }
      postBtn.disabled = true;
      setStatus(postStatus, "正在递交至后台审核队列…", "is-gold");

      fetch(apiBase() + "/forum/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + sess.token
        },
        body: JSON.stringify({ content: content, board: currentBoard() })
      })
        .then(function (res) {
          if (res.status === 401) {
            saveSession(null);
            syncAuthUI();
            setStatus(authStatus, "邮箱验证已过期，请重新验证。", "is-error");
            return null;
          }
          return res.json().then(function (d) { return { status: res.status, data: d }; });
        })
        .then(function (r) {
          postBtn.disabled = false;
          if (!r) return;
          if ((r.status === 200 || r.status === 201) && r.data && r.data.ok) {
            postText.value = "";
            setStatus(postStatus, "已提交成功！评论已存入后台，作者审核通过后将以匿名形式公开上线。", "is-ok");
            return;
          }
          if (r.status === 429) {
            setStatus(postStatus, "发送太快了，请稍候再试。", "is-error");
          } else {
            setStatus(postStatus, (r.data && r.data.error) || "提交失败，请稍后再试。", "is-error");
          }
        })
        .catch(function () {
          postBtn.disabled = false;
          setStatus(postStatus, "无法连接后端，提交失败。", "is-error");
        });
    });

    syncAuthUI();
    loadPosts();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
