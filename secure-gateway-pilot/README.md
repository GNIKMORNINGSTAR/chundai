# 春岱安全网关 · 虚拟测试原型
参见 SECURITY-PLAN.md。**这不是正式版，所有虚拟数据与真账隔离。**
- Node.js 22+，核心无第三方运行时依赖。测试：`node test.mjs && node resilience.test.mjs`。浏览器测试：单独安装兼容 Playwright 与 Chromium，`node browser.test.cjs`（两套模拟设备，使用本机临时 HTTP 测试，不接触真实账务）。不要把测试 HTTP 配置用于外网。
- 正式启动程序要求 HTTPS ORIGIN、GITHUB_SERVER_TOKEN（只限新建专用私有库 Contents RW）、DATA_KEY（独立 32 字节随机 hex 密钥）、ADMIN_PASSWORD_HASH（安全管理端口令验证器，`make-admin-hash.mjs` 从隐藏终端输入读取生成）。密钥/口令/PAT 不写入源码、命令参数、部署日志或聊天。服务器仅监听 loopback，由受信 TLS 反向代理转发；固定来源、TLS、代理限流、备份和告警先配置。
- 明确负责人批准后，在新专用私库中运行 `CONFIRM_VIRTUAL_INIT=CREATE-VIRTUAL-ONLY node init.mjs` 仅初始化虚拟文件，存在时拒绝覆盖。再运行 `node server.mjs`。禁止将真实数据认作该虚拟 schema 导入。
- `/admin/` 管理后台与 `/pos/` 营业台。只通过网关操作；GitHub API 仅服务器连接。服务器只提供固定页面与 API 路径；源码/初始化程序和 Secret 不暴露给客户端。
- 数据容量：当前虚拟账加密前安全限制450 KB；API 限额和 Git 历史使 GitHub 不适合作为无限增长的业务数据库。正式需容量预警、归档策略、独立恢复流程与实际合规评估。
