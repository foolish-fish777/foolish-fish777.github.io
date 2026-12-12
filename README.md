# foolish-fish777.github.io

`sumiger.me` 的个人站点（GitHub Pages 发布），采用千禧年（Y2K）梦核与经典桌面视觉风格。

## 页面结构

- `/` 首页（我制作的 App、讨论区入口、联系我、底部「作者的个人看法」入口）
- `/apps/max-timetable/` MAX课程表
- `/apps/unzip-bao/` 解压宝
- `/apps/watanabe-bookkeeping/` 渡边记账
- `/thoughts/verify/` 作者的个人看法 · 问题验证页
- `/thoughts/` 作者的个人看法 · 文章列表（验证通过后可见）
- `/thoughts/article/` 作者的个人看法 · 内容子页
- `/forum/` 讨论区（邮箱验证码注册、前台匿名、审核后上线）
- `/admin/` 统一后台管理（访问统计 + 讨论区审核与邮箱查看 + 个人看法文章管理）
- `/privacy/` 隐私政策索引及各应用隐私政策与用户协议
- `/subscription/` 订阅说明
- `/404.html` 未找到页面

## 后端服务

访问统计、讨论区邮箱验证/审核与「作者的个人看法」服务端校验均由独立的 Azure Functions（Python 3.11 + Azure Table Storage）托管运行，不存放于本公开静态仓库。

> 注意：自定义域名文件 `CNAME`（`sumiger.me`）与 `.nojekyll` 请保持原样，切勿将真实密钥、口令或验证答案提交到本公开仓库。
