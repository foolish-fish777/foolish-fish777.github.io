const { TableClient } = require("@azure/data-tables");

const CONN_ENV = () =>
  process.env.STORAGE_CONNECTION_STRING || process.env.AzureWebJobsStorage || "";

const initializedTables = new Set();

async function getTable(tableName) {
  const conn = CONN_ENV();
  if (!conn) throw new Error("AzureWebJobsStorage is not configured");
  const client = TableClient.fromConnectionString(conn, tableName);
  if (!initializedTables.has(tableName)) {
    try {
      await client.createTable();
    } catch (err) {
      if (err && err.statusCode !== 409) throw err;
    }
    initializedTables.add(tableName);
  }
  return client;
}

/* Reverse-timestamp RowKey so Table Storage lexicographical order = newest first */
function reverseId() {
  const max = 9999999999999;
  const inv = String(max - Date.now()).padStart(13, "0");
  const rand = Math.floor(Math.random() * 1e6).toString(36).padStart(4, "0");
  return `${inv}-${rand}`;
}

const STARTER_ARTICLES = [
  {
    slug: "first-note-sample",
    title: "第一篇随便写的示例（可在后台改掉）",
    subtitle: "测试用的占位文章",
    content:
      "如果你看到这段话，说明门已经顺利打开了。\n\n" +
      "这篇文章存在你的 Azure 私有存储表里，不会出现在公开的 GitHub 仓库里。\n\n" +
      "随时去 https://sumiger.me/admin/ 输入你的 ADMIN_TOKEN，就可以把这篇删掉或者改成你想写的东西。",
  },
  {
    slug: "afternoon-hallway-note",
    title: "关于下午四点半的空走廊（示例模板）",
    subtitle: "另一个占位条目",
    content:
      "有时候觉得网页就像一间没人路过的小房间，自己摆两把椅子就挺舒服。\n\n" +
      "点左上角「回列表」就能回到文章目录。",
  },
];

async function ensureStarterThoughts(table) {
  const existing = [];
  for await (const entity of table.listEntities({
    queryOptions: { filter: "PartitionKey eq 'article'" },
  })) {
    existing.push(entity);
    if (existing.length > 0) return;
  }
  const now = new Date().toISOString();
  for (const item of STARTER_ARTICLES) {
    await table.upsertEntity({
      partitionKey: "article",
      rowKey: item.slug,
      title: item.title,
      subtitle: item.subtitle,
      content: item.content,
      created_at: now,
      updated_at: now,
    });
  }
}

module.exports = {
  getTable,
  reverseId,
  ensureStarterThoughts,
};
