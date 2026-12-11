# foolish-fish777.github.io

`sumiger.me` 的个人站点（GitHub Pages 发布），采用后现代个人主义 × 浪漫主义 × 神秘主义暗夜视觉体系（Nocturne Archive）。

## 页面结构

- `/` 首页（我制作的 App、作者的个人看法入口、讨论区入口、联系我）
- `/apps/max-timetable/` MAX课程表
- `/apps/unzip-bao/` 解压宝
- `/apps/watanabe-bookkeeping/` 渡边记账
- `/thoughts/verify/` 作者的个人看法 · 密匙验证页
- `/thoughts/` 作者的个人看法 · 文章列表（验证通过后可见）
- `/thoughts/article/` 作者的个人看法 · 内容子页
- `/forum/` 讨论区（邮箱验证码注册、前台匿名、审核后上线）
- `/admin/` 作者管理后台（讨论区审核与邮箱查看 + 个人看法文章撰写管理）
- `/privacy/` 隐私政策索引及各应用隐私政策与用户协议
- `/subscription/` 订阅说明
- `/404.html` 未找到页面

## 后端服务

讨论区与「作者的个人看法」密匙验证均由 Azure Functions 后端提供，代码与部署文档见 [`backend/azure-functions/README.md`](backend/azure-functions/README.md)。

> 注意：自定义域名文件 `CNAME`（`sumiger.me`）与 `.nojekyll` 请保持原样，切勿将真实密钥或验证答案提交到本公开仓库。
