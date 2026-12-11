const { app } = require("@azure/functions");
const { originAllowed, preflight, json, readJson, clientIp } = require("../lib/http");
const {
  timingSafeEqualStr,
  signToken,
  verifyToken,
  extractBearer,
  isAdmin,
  checkRateLimit,
} = require("../lib/auth");
const { getTable, ensureStarterThoughts } = require("../lib/storage");

const SLUG_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const THOUGHTS_TTL_SEC = 4 * 3600; // 4 hours per verification

/* POST /api/thoughts/verify — validates answer against env.THOUGHTS_ANSWER */
app.http("thoughtsVerify", {
  methods: ["POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "thoughts/verify",
  handler: async (request) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    const ip = clientIp(request);
    if (!checkRateLimit(`thoughts-verify:${ip}`, 8, 15 * 60 * 1000)) {
      return json(request, 429, { ok: false, error: "尝试次数过多，请 15 分钟后再试" });
    }

    const expected = (process.env.THOUGHTS_ANSWER || "").trim();
    if (!expected) {
      return json(request, 500, { ok: false, error: "服务端尚未配置 THOUGHTS_ANSWER 环境变量" });
    }

    let body;
    try {
      body = await readJson(request, 2048);
    } catch (err) {
      return json(request, err.status || 400, { ok: false, error: err.message });
    }

    const provided = typeof body.answer === "string" ? body.answer.trim() : "";
    if (!provided || !timingSafeEqualStr(provided.toUpperCase(), expected.toUpperCase())) {
      return json(request, 401, { ok: false, error: "答案不正确" });
    }

    const token = signToken({ scope: "thoughts" }, THOUGHTS_TTL_SEC);
    return json(request, 200, { ok: true, token });
  },
});

/* GET /api/thoughts/articles — requires valid thoughts token */
app.http("thoughtsList", {
  methods: ["GET", "OPTIONS"],
  authLevel: "anonymous",
  route: "thoughts/articles",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    const session = verifyToken(extractBearer(request), "thoughts");
    if (!session) return json(request, 401, { ok: false, error: "未通过验证或会话已过期" });

    try {
      const table = await getTable("ThoughtsArticles");
      await ensureStarterThoughts(table);
      const articles = [];
      for await (const entity of table.listEntities({
        queryOptions: { filter: "PartitionKey eq 'article'" },
      })) {
        articles.push({
          slug: entity.rowKey,
          title: entity.title,
          subtitle: entity.subtitle || "",
          created_at: entity.created_at,
          updated_at: entity.updated_at,
        });
      }
      articles.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
      return json(request, 200, { ok: true, articles });
    } catch (err) {
      context.error("thoughtsList error:", err);
      return json(request, 500, { ok: false, error: "加载文章列表失败" });
    }
  },
});

/* GET /api/thoughts/articles/{slug} — requires valid thoughts token */
app.http("thoughtsGet", {
  methods: ["GET", "OPTIONS"],
  authLevel: "anonymous",
  route: "thoughts/articles/{slug}",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });

    const session = verifyToken(extractBearer(request), "thoughts");
    if (!session) return json(request, 401, { ok: false, error: "未通过验证或会话已过期" });

    const slug = (request.params.slug || "").trim();
    if (!SLUG_RE.test(slug)) return json(request, 400, { ok: false, error: "invalid slug" });

    try {
      const table = await getTable("ThoughtsArticles");
      const entity = await table.getEntity("article", slug);
      return json(request, 200, {
        ok: true,
        article: {
          slug: entity.rowKey,
          title: entity.title,
          subtitle: entity.subtitle || "",
          content: entity.content || "",
          created_at: entity.created_at,
          updated_at: entity.updated_at,
        },
      });
    } catch (err) {
      if (err && err.statusCode === 404) {
        return json(request, 404, { ok: false, error: "文章不存在" });
      }
      context.error("thoughtsGet error:", err);
      return json(request, 500, { ok: false, error: "读取文章失败" });
    }
  },
});

/* GET & POST /api/thoughts/admin/articles — author CMS */
app.http("thoughtsAdmin", {
  methods: ["GET", "POST", "OPTIONS"],
  authLevel: "anonymous",
  route: "thoughts/admin/articles",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });
    if (!isAdmin(request)) return json(request, 401, { ok: false, error: "unauthorized" });

    try {
      const table = await getTable("ThoughtsArticles");
      await ensureStarterThoughts(table);

      if (request.method === "GET") {
        const articles = [];
        for await (const entity of table.listEntities({
          queryOptions: { filter: "PartitionKey eq 'article'" },
        })) {
          articles.push({
            slug: entity.rowKey,
            title: entity.title,
            subtitle: entity.subtitle || "",
            content: entity.content || "",
            created_at: entity.created_at,
            updated_at: entity.updated_at,
          });
        }
        articles.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
        return json(request, 200, { ok: true, articles });
      }

      const body = await readJson(request, 262144);
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const subtitle = typeof body.subtitle === "string" ? body.subtitle.trim() : "";
      const content = typeof body.content === "string" ? body.content.trim() : "";

      if (!SLUG_RE.test(slug)) {
        return json(request, 400, { ok: false, error: "slug 仅支持字母、数字、连字符和下划线" });
      }
      if (!title || !content) {
        return json(request, 400, { ok: false, error: "标题和正文不能为空" });
      }

      const now = new Date().toISOString();
      let createdAt = now;
      try {
        const prev = await table.getEntity("article", slug);
        if (prev && prev.created_at) createdAt = prev.created_at;
      } catch {}

      await table.upsertEntity({
        partitionKey: "article",
        rowKey: slug,
        title,
        subtitle,
        content,
        created_at: createdAt,
        updated_at: now,
      });

      return json(request, 200, { ok: true, slug });
    } catch (err) {
      context.error("thoughtsAdmin error:", err);
      return json(request, err.status || 500, { ok: false, error: err.message || "保存失败" });
    }
  },
});

/* DELETE /api/thoughts/admin/articles/{slug} */
app.http("thoughtsAdminDelete", {
  methods: ["DELETE", "OPTIONS"],
  authLevel: "anonymous",
  route: "thoughts/admin/articles/{slug}",
  handler: async (request, context) => {
    if (request.method === "OPTIONS") return preflight(request);
    if (!originAllowed(request)) return json(request, 403, { ok: false, error: "origin not allowed" });
    if (!isAdmin(request)) return json(request, 401, { ok: false, error: "unauthorized" });

    const slug = (request.params.slug || "").trim();
    if (!SLUG_RE.test(slug)) return json(request, 400, { ok: false, error: "invalid slug" });

    try {
      const table = await getTable("ThoughtsArticles");
      await table.deleteEntity("article", slug);
      return json(request, 200, { ok: true, deleted: slug });
    } catch (err) {
      if (err && err.statusCode === 404) {
        return json(request, 404, { ok: false, error: "文章不存在" });
      }
      context.error("thoughtsAdminDelete error:", err);
      return json(request, 500, { ok: false, error: "删除失败" });
    }
  },
});
