# WWA 通联日志

World Wide Award 业余无线电活动的多人共享通联日志站。

- 记录粒度：一天 × 一个模式为一条记录，波段格内换行分隔多个呼号（沿用飞书「2026WWA」表格蓝本）
- 积分规则：WWA 官方 2027 版（CW=10、SSB=5、FT8/FT4/FT2=2、RTTY/PSK=5）
- 波段：80/40/20/15/10 米（5 个 HF 波段）
- 技术栈：Vue 3 + Vite + Pinia + PocketBase（本地文件数据库）

## 本地开发

```bash
npm install
npm run dev          # 前端 Vite (端口见 .env SITE_PORT)
# 另开终端启动后端：
./wwa start          # PocketBase + nginx
```

## 部署到阿里云 ECS（LNMP）

与 hamstudy 项目同一套流程：

1. 上传/克隆项目到服务器（如 `/var/www/wwa`），`npm ci && npm run build`
2. 下载对应平台的 PocketBase 二进制到 `pb/bin/pocketbase`（仓库不入库二进制，版本见 `.env.example` 的 `PB_VERSION`）：
   ```bash
   mkdir -p pb/bin
   wget https://github.com/pocketbase/pocketbase/releases/download/v0.40.6/pocketbase_0.40.6_linux_amd64.zip
   unzip -o pocketbase_0.40.6_linux_amd64.zip pocketbase -d pb/bin && chmod +x pb/bin/pocketbase
   ```
3. `cp .env.example .env`，改 `PB_ADMIN_PWD`、`SERVER_NAME`（域名）、`SITE_PORT=80`
4. 初始化 PocketBase 超级管理员：
   ```bash
   ./pb/bin/pocketbase --dir ./pb/pb_data superuser create admin@你的域名 email 密码
   ```
   `pb/pb_data/` 为空即可让 `pb_migrations/` 自动建表；已有数据则从备份恢复（见下节）。
5. 生成并部署配置：
   ```bash
   python3 tools/config.py render
   sudo cp deploy/nginx.generated.conf /etc/nginx/conf.d/wwa.conf
   sudo cp deploy/pocketbase.generated.service /etc/systemd/system/wwa.service
   sudo systemctl daemon-reload && sudo systemctl enable --now wwa
   sudo nginx -t && sudo nginx -s reload
   ```

`pb/pb_hooks/` 是 PocketBase 服务端 JS 钩子（白名单自动生效、呼号登录兼容），随代码部署并自动加载，无需额外操作；新增迁移会在服务启动时自动执行。

## 账号邮箱与找回密码

- 登录仍然用呼号；注册时新增必填邮箱，邮箱用于接收密码重置和邮箱变更确认邮件。老账号（邮箱仍是 `呼号@wwa.local`）可继续用呼号登录，进入「用户设置 → 账号安全」填写真实邮箱完成迁移。
- 修改密码：用户设置里输入当前密码 + 新密码；服务端要求 `oldPassword`。
- 修改邮箱：用户设置里填写新邮箱后，PocketBase 会向**新邮箱**发确认邮件；点击邮件链接（`/confirm-email?token=...`）并输入当前密码后才真正生效。确认前旧邮箱仍然有效。
- 忘记密码：登录页点「忘记密码？」，输入注册邮箱；邮件链接为 `/reset-password?token=...`，打开后设置新密码。
- 邮件发送依赖 PocketBase 后台的 SMTP 配置；上线前还需在 **Settings → Application URL** 填站点公网地址（例如 `https://wwa.bh4gaa.top`），否则邮件里的链接会指向 `localhost`。邮件模板由 `pb_migrations/1797600000_users_email_recovery.js` 自动设置为中文模板并指向本站前端页面。

## 数据库备份

PocketBase 的个人数据全部位于 `pb/pb_data/`（核心是 SQLite 文件 `data.db`，另含 `storage/`、WAL 等），该目录已从 git 中排除，**切勿提交**。它包含所有用户账号（含密码哈希）、日志、活动、授权/申请/白名单以及超级管理员。

推荐用 PocketBase 后台 **Settings → Backups** 做手动/定时备份和恢复（备份为完整 zip，含数据库与 storage）；或在停服后复制整个 `pb/pb_data/` 目录。

## 目录结构

```
wwa/
├── src/             # Vue 前端源码
│   ├── views/       # 登录页 / 实时战况 / 通联日志
│   ├── stores/      # user / logs 两个 Pinia store
│   ├── lib/         # pb(登录)、callsign(呼号)、scoring(积分)
│   └── styles/      # 主题
├── pb/              # PocketBase
│   ├── pb_data/     # 个人数据（SQLite + storage，已忽略，需单独备份）
│   ├── pb_hooks/    # 服务端 JS 钩子（白名单自动生效）
│   └── pb_migrations/  # 数据库迁移（表结构、规则、字段演进）
├── deploy/          # nginx / systemd 模板（*.generated.* 不入库）
├── tools/           # config.py 等运维脚本
└── wwa              # 本机服务控制脚本
```

## 本地开发（前端）配置

- 后端地址固定使用 `location.origin + /pb`，生产由 nginx 反代到 PocketBase（127.0.0.1:8199）
- 新环境/迁移用户密码等敏感值一律通过环境变量或 `.env` 注入，不写死在仓库中
