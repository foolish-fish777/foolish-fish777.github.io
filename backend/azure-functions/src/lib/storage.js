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
    slug: "on-solitude-and-craft",
    title: "关于孤独与造物（示例模板）",
    subtitle: "你可以在 /admin/ 后台随时编辑或删除这篇示例",
    content:
      "这是一篇预置在「作者的个人看法」中的示例手记。\n\n" +
      "当你通过 Azure Functions 后端与密匙验证来到这里时，说明整个验证链路与子页读取已经完整跑通。\n\n" +
      "所有文章均保存在你的 Azure Table Storage 私有表中，不会出现在公开的 GitHub 仓库里。前往 https://sumiger.me/admin/ 输入你的 ADMIN_TOKEN，即可撰写、修改或删除任意文章。",
  },
  {
    slug: "notes-after-midnight",
    title: "午夜之后的私人断想（示例模板）",
    subtitle: "未竟之言 · 模板条目",
    content:
      "有些观点不必向所有人解释，也不必追求共识。\n\n" +
      "点击上方「返回看法列表」可回到索引页；在 /admin/ 后台中你可以直接用自己的文字替换本篇内容。",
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
