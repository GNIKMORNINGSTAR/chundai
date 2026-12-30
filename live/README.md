# 春岱 · 门店经营正式版（待发布与迁移）
统一营业界面、共用门店同步码；独立私有账务仓 chundai-live-data，AES-GCM 认证加密，逐批 SHA CAS 与对应回执确认。生产页面不能自动初始化或整库覆盖；首次迁移由维护人员核对最终旧账，已有账务禁止重复初始化。旧站保留作为历史备份，不能同时作为记账源。
- 批次原子提交，重复操作 ID 不重复扣库，离线队列存本机直至远端回读确认，冲突不清除原始待同步记录。
- 历史记录仅保留已有实际库存和营收；导出的完整 JSON 可供独立备份核对。不自动启用旧文字 BOM。
- 使用共享门店码意味着任何持码人员可以读写此唯一专用仓，所有设备必须可信且有设备锁，浏览器本机缓存不是独立保密边界。勿将授权码放入源码或公开记录；人员变化、设备遗失时撤销或轮换授权。
- 加密大账务自动 gzip，容量预警；仍有明确容量上限，归档前必须核对营收和库存并保留历史账，不可删除本机待传。
- 验收：node github-store.test.mjs && node ui.test.mjs && node capacity.test.mjs。全部使用虚拟账和模拟传输，不会触及正式数据。生产仓只读核验及多设备真实使用需在迁移后完成。

## Mobile and settings polish
Build the three UI transforms in build_demo.py. Mobile checkout mirrors the existing single submit handler and uses bottom safe-area padding; no changes to the business data schema, sync API or ledger encryption. Data panel holds sync/relogin/offline controls with a compact warning dot on its header entry. The new settings hub offers 16 grouped links to existing editors and pages. Regression checks: `node mobile-checkout-ui.test.mjs`, `node settings-center.test.mjs index.html`, plus previous tests. New service worker shell cache version; previous cache becomes unused (no ledger data in shell).

Display density is device-local, defaults to compact on phones, and has standard/comfortable modes and reset. It only changes selective layout/font sizing and keeps checkout targets accessible. See `node display-density.test.mjs`.

## Trusted device login and continuous density
A checked "记住此设备" stores an AES-GCM encrypted authorization record in browser IndexedDB with a non-extractable origin-local key. After one confirmed online login this browser can restore credentials on reload, including cached offline use under the existing trust limits. Logout refuses with pending records and erases the saved device credential; a revoked token disables remembered login. Trusted browser origin and OS/device locks are still the security boundary; do not remember on shared or public devices. Credential material is never in repository code or the cloud ledger. The 70–120% slider and inventory card reflow are local display preferences only. Old three-mode settings are mapped to compatible percentages. Tests: `node remember-device.test.mjs`, `node extended-density.test.mjs index.html` plus prior regression suite.

UI cleanup: normal synced operation has no recovery export or misleading dashboard backup nag; only unsynced/failed records reveal recovery backup and a warning. Full JSON and CSV remain under Data. Device maintenance actions are collapsed, offline shell is prepared silently, and the old inactive scheduled-export wording is removed. Recovery safety and cloud ledger/sync semantics are unchanged.

Trusted login follow-up: after a valid remembered device and previously verified local ledger, restore immediately and reconnect in the background. Temporary API throttling, outages or storage access failures retain the encrypted saved authorization and retry; confirmed revocation still locks and clears trusted access. The trusted offline period is unchanged. Regression checks cover four successive fresh contexts, slow network, rate limiting, temporary IndexedDB access failure and reconnect without input.
