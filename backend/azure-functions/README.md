# sumiger.me — Azure Functions 后端部署说明

本目录为 `sumiger.me` 提供完整的后端服务（与你的 `func-sumiger-analytics` 同平台，基于 Azure Functions Node.js v4 + Azure Table Storage，直接复用 Function App 自带的 `AzureWebJobsStorage`，**无需额外建库**）：

1. **「作者的个人看法」密匙验证与私密文章保护**
   - 验证答案保存在 Azure 环境变量 `THOUGHTS_ANSWER` 中，**绝不写入公开 GitHub 仓库**。
   - 文章正文存放在 Azure Table Storage 的 `ThoughtsArticles` 表中，只有回答正确拿到签名令牌后才能拉取列表与子页正文。
2. **「讨论区」邮箱验证码 + 前台匿名 / 后台见邮箱 + 审核后上线**
   - 通过你的 `MAXscheduleMAX@gmail.com` 发送 6 位数字验证码（支持 Microsoft Graph OAuth2 和 SMTP 双模式）。
   - 验证通过后前台仅展示匿名代号（如 `匿影 · #419`），公开接口绝不返回邮箱。
   - 所有新评论默认进入 `pending` 审核队列；只有你在 `https://sumiger.me/admin/` 后台查看邮箱并点击 **通过上线** 后，才会出现在前台讨论区。

---

## 第一步：在 Azure Portal 配置环境变量

打开你的 Azure Function App（可以直接复用 `func-sumiger-analytics`，或者新建一个 Node.js 20+ 的 Function App 并同步更新 `js/config.js` 中的 `API_BASE`），进入 **Settings → Environment variables（环境变量）**，添加以下配置：

| 变量名 | 说明 |
| --- | --- |
| `ADMIN_TOKEN` | 你自己设定的管理员后台口令（用于登录 `https://sumiger.me/admin/`） |
| `TOKEN_SECRET` | 一串 32 位以上随机字符串，用于签发会话令牌 |
| `THOUGHTS_ANSWER` | 「作者的个人看法」验证问题的正确答案（**仅填在 Azure 后台，绝不提交到 GitHub**） |
| `MAIL_PROVIDER` | 填 `graph`（推荐，微软官方 Graph API OAuth2）或 `smtp` |
| `MAIL_FROM` | `MAXscheduleMAX@gmail.com` |

### 发信配置二选一（使用 `MAXscheduleMAX@gmail.com`）

#### 方案 A：Microsoft Graph API OAuth2（推荐，`MAIL_PROVIDER=graph`）
微软个人 Outlook 账号已停用旧版基础密码 SMTP，推荐通过 Graph API 发信：
1. 在 [Azure Portal → App registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade) 注册一个应用（支持的账户类型选 **Personal Microsoft accounts only** 或 **Any org + personal**），添加重定向 URI `http://localhost`（平台选 Mobile and desktop / Public client），在 API permissions 添加 `Mail.Send` 与 `offline_access`。
2. 用 `MAXscheduleMAX@gmail.com` 授权获取一次 `refresh_token`。
3. 将以下三个值填入 Azure Function 环境变量：
   - `OUTLOOK_CLIENT_ID`
   - `OUTLOOK_CLIENT_SECRET`（如为机密客户端）
   - `OUTLOOK_REFRESH_TOKEN`

#### 方案 B：SMTP（`MAIL_PROVIDER=smtp`）
如果你使用支持 SMTP 的发信服务或开启了应用密码的 SMTP：
- `SMTP_HOST`（例如 `smtp-mail.outlook.com` 或 Resend/Brevo 的 SMTP 主机）
- `SMTP_PORT`（`587` 或 `465`）
- `SMTP_USER`
- `SMTP_PASS`

---

## 第二步：安装依赖并部署到 Azure

在本地打开终端进入本目录：

```bash
cd backend/azure-functions
npm install
func azure functionapp publish <你的FunctionApp名称>
```

> 如果新建了独立的 Function App（不是 `func-sumiger-analytics`），记得把网站根目录 `js/config.js` 里的 `API_BASE` 改成 `https://<你的FunctionApp名称>.azurewebsites.net/api`。

---

## 第三步：验证接口与使用后台

1. 浏览器访问 `https://<你的FunctionApp名称>.azurewebsites.net/api/forum/health`，返回 `{"ok":true,"service":"sumiger-forum-azure"}` 即表示后端上线成功。
2. 打开 `https://sumiger.me/admin/`，输入你在 Azure 配置的 `ADMIN_TOKEN`：
   - **讨论区审核**：查看待审核评论与发帖人真实邮箱，点击「通过上线」或「拒绝 / 删除」。
   - **个人看法文章管理**：编辑预置的示例文章或撰写全新私密文章。
3. 打开 `https://sumiger.me/thoughts/verify/` 测试密匙验证与文章阅读。
