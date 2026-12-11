const crypto = require("crypto");
const { app } = require("@azure/functions");
const { originAllowed, preflight, json, readJson, clientIp } = require("../lib/http");
const {
  sha256Hex,
  signToken,
  verifyToken,
  extractBearer,
  isAdmin,
  checkRateLimit,
} = require("../lib/auth");
const { getTable, reverseId } = require("../lib/storage");
const { sendVerificationCode } = require("../lib/mailer");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_CONTENT_LEN = 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_SEC = 30 * 24 * 3600; // 30 days

function makeAnonName(emailHash) {
  const num = parseInt(emailHash.slice(0, 6), 16) % 9000 + 1000;
  return `路过的云 · #${num}`;
}

/* GET /api/forum/health */
app.http("forumHealth", {
  methods: ["GET", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/health",
  handler: async (request) => {
    if (request.method === "OPTIONS") return preflight(request);
    return json(request, 200, { ok: true, service: "sumiger-forum-azure" });
  },
});

/* POST /api/forum/send-code */
app.http("forumSendCode", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/send-code",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    let body;
    try {
      body = await readJson(request, 4096);
    } catch (err) {
      return json(request, err.status || 400, { ok: false, error: err.message });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email) || email.length > 160) {
      return json(request, 400, { ok: false, error: "邮箱格式不正确" });
    }

    const ip = clientIp(request);
    if (!checkRateLimit(`otp-email:${email}`, 3, 10 * 60 * 1000) ||
        !checkRateLimit(`otp-ip:${ip}`, 10, 10 * 60 * 1000)) {
      return json(request, 429, { ok: false, error: "验证码请求过于频繁，请 10 分钟后再试" });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const emailHash = sha256Hex(email);
    const codeHash = sha256Hex(`${email}:${code}`);
    const expiresAt = Date.now() + OTP_TTL_MS;

    try {
      const codesTable = await getTable("ForumCodes");
      await codesTable.upsertEntity({
        partitionKey: "otp",
        rowKey: emailHash,
        email,
        codeHash,
        expiresAt,
        attempts: 0,
      });

      await sendVerificationCode(email, code);
      return json(request, 200, { ok: true });
    } catch (err) {
      context.error("forumSendCode error:", err);
      return json(request, 500, { ok: false, error: "发送验证码失败，请检查邮件服务配置" });
    }
  },
});

/* POST /api/forum/verify-code */
app.http("forumVerifyCode", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/verify-code",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    let body;
    try {
      body = await readJson(request, 4096);
    } catch (err) {
      return json(request, err.status || 400, { ok: false, error: err.message });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(code)) {
      return json(request, 400, { ok: false, error: "请输入正确的邮箱和 6 位验证码" });
    }

    const emailHash = sha256Hex(email);
    try {
      const codesTable = await getTable("ForumCodes");
      let rec;
      try {
        rec = await codesTable.getEntity("otp", emailHash);
      } catch {
        return json(request, 401, { ok: false, error: "验证码无效或已过期" });
      }

      if (Number(rec.expiresAt || 0) < Date.now()) {
        await codesTable.deleteEntity("otp", emailHash).catch(() => {});
        return json(request, 401, { ok: false, error: "验证码已过期，请重新获取" });
      }

      const attempts = Number(rec.attempts || 0);
      if (attempts >= 5) {
        await codesTable.deleteEntity("otp", emailHash).catch(() => {});
        return json(request, 429, { ok: false, error: "错误次数过多，请重新获取验证码" });
      }

      const expectedHash = sha256Hex(`${email}:${code}`);
      if (rec.codeHash !== expectedHash) {
        await codesTable.upsertEntity({
          partitionKey: "otp",
          rowKey: emailHash,
          email,
          codeHash: rec.codeHash,
          expiresAt: rec.expiresAt,
          attempts: attempts + 1,
        });
        return json(request, 401, { ok: false, error: "验证码错误" });
      }

      // Single-use OTP: delete immediately
      await codesTable.deleteEntity("otp", emailHash).catch(() => {});

      // Register / retrieve persistent anonymous identity mapped to email
      const usersTable = await getTable("ForumUsers");
      let anonName = makeAnonName(emailHash);
      try {
        const existingUser = await usersTable.getEntity("user", emailHash);
        if (existingUser && existingUser.anonName) anonName = existingUser.anonName;
      } catch {
        await usersTable.upsertEntity({
          partitionKey: "user",
          rowKey: emailHash,
          email,
          anonName,
          verifiedAt: new Date().toISOString(),
        });
      }

      const token = signToken(
        { scope: "forum", email, anonName, sub: emailHash },
        SESSION_TTL_SEC
      );
      return json(request, 200, { ok: true, token, anon_name: anonName });
    } catch (err) {
      context.error("forumVerifyCode error:", err);
      return json(request, 500, { ok: false, error: "验证服务暂时不可用" });
    }
  },
});

/* GET & POST /api/forum/posts */
app.http("forumPosts", {
  methods: ["GET", "POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/posts",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    if (request.method === "GET") {
      try {
        const postsTable = await getTable("ForumPosts");
        const posts = [];
        for await (const entity of postsTable.listEntities({
          queryOptions: { filter: "PartitionKey eq 'post' and status eq 'approved'" },
        })) {
          // NEVER expose entity.email in public GET /posts
          posts.push({
            id: entity.rowKey,
            anon_name: entity.anonName,
            content: entity.content,
            created_at: entity.createdAt,
          });
          if (posts.length >= 100) break;
        }
        return json(request, 200, { ok: true, posts });
      } catch (err) {
        context.error("GET forum/posts error:", err);
        return json(request, 500, { ok: false, error: "读取讨论区失败" });
      }
    }

    // POST /api/forum/posts — requires verified email session token
    const session = verifyToken(extractBearer(request), "forum");
    if (!session || !session.email || !session.anonName) {
      return json(request, 401, { ok: false, error: "请先完成邮箱验证码验证" });
    }

    if (!checkRateLimit(`post:${session.sub}`, 5, 5 * 60 * 1000)) {
      return json(request, 429, { ok: false, error: "提交太频繁，请稍后再试" });
    }

    let body;
    try {
      body = await readJson(request, 16384);
    } catch (err) {
      return json(request, err.status || 400, { ok: false, error: err.message });
    }

    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (content.length < 1 || content.length > MAX_CONTENT_LEN) {
      return json(request, 400, { ok: false, error: "内容长度需在 1 到 1000 字之间" });
    }

    const id = reverseId();
    const now = new Date().toISOString();
    try {
      const postsTable = await getTable("ForumPosts");
      await postsTable.upsertEntity({
        partitionKey: "post",
        rowKey: id,
        anonName: session.anonName,
        email: session.email, // Stored privately for admin moderation view ONLY
        content,
        status: "pending", // Always enters moderation queue first
        createdAt: now,
      });
      return json(request, 201, {
        ok: true,
        status: "pending",
        id,
      });
    } catch (err) {
      context.error("POST forum/posts error:", err);
      return json(request, 500, { ok: false, error: "提交失败，请稍后再试" });
    }
  },
});

/* GET /api/forum/admin/posts — admin sees all posts INCLUDING real email */
app.http("forumAdminList", {
  methods: ["GET", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/admin/posts",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });
    if (!isAdmin(request)) return json(request, 401, { ok: false, error: "unauthorized" });

    try {
      const postsTable = await getTable("ForumPosts");
      const posts = [];
      for await (const entity of postsTable.listEntities({
        queryOptions: { filter: "PartitionKey eq 'post'" },
      })) {
        posts.push({
          id: entity.rowKey,
          anon_name: entity.anonName,
          email: entity.email,
          content: entity.content,
          status: entity.status || "pending",
          created_at: entity.createdAt,
        });
        if (posts.length >= 200) break;
      }
      return json(request, 200, { ok: true, posts });
    } catch (err) {
      context.error("forumAdminList error:", err);
      return json(request, 500, { ok: false, error: "读取后台队列失败" });
    }
  },
});

/* POST /api/forum/admin/posts/{id}/moderate — approve or reject */
app.http("forumAdminModerate", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/admin/posts/{id}/moderate",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });
    if (!isAdmin(request)) return json(request, 401, { ok: false, error: "unauthorized" });

    const id = (request.params.id || "").trim();
    if (!id) return json(request, 400, { ok: false, error: "missing id" });

    let body;
    try {
      body = await readJson(request, 2048);
    } catch (err) {
      return json(request, err.status || 400, { ok: false, error: err.message });
    }

    const action = body.action;
    if (action !== "approve" && action !== "reject") {
      return json(request, 400, { ok: false, error: "action must be approve or reject" });
    }

    try {
      const postsTable = await getTable("ForumPosts");
      const existing = await postsTable.getEntity("post", id);
      await postsTable.upsertEntity({
        partitionKey: "post",
        rowKey: id,
        anonName: existing.anonName,
        email: existing.email,
        content: existing.content,
        status: action === "approve" ? "approved" : "rejected",
        createdAt: existing.createdAt,
        reviewedAt: new Date().toISOString(),
      });
      return json(request, 200, { ok: true, id, status: action === "approve" ? "approved" : "rejected" });
    } catch (err) {
      if (err && err.statusCode === 404) {
        return json(request, 404, { ok: false, error: "post not found" });
      }
      context.error("forumAdminModerate error:", err);
      return json(request, 500, { ok: false, error: "审核操作失败" });
    }
  },
});

/* DELETE /api/forum/admin/posts/{id} */
app.http("forumAdminDelete", {
  methods: ["DELETE", "OPTIONS"],
  authLevel: "anonymous",
  route: "forum/admin/posts/{id}",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });
    if (!isAdmin(request)) return json(request, 401, { ok: false, error: "unauthorized" });

    const id = (request.params.id || "").trim();
    if (!id) return json(request, 400, { ok: false, error: "missing id" });

    try {
      const postsTable = await getTable("ForumPosts");
      await postsTable.deleteEntity("post", id);
      return json(request, 200, { ok: true, deleted: id });
    } catch (err) {
      if (err && err.statusCode === 404) {
        return json(request, 404, { ok: false, error: "post not found" });
      }
      context.error("forumAdminDelete error:", err);
      return json(request, 500, { ok: false, error: "删除失败" });
    }
  },
});
