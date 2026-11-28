# 纸间来信 · Between the Lines

一个手账风格的 AI 社交陪伴与破冰练习网站。Vue 3 + Django 实现，聊天接入 DeepSeek 大模型，未配置 Key 时自动回退本地规则引擎。

## 已实现

- **首页**：今日欢迎语、社交任务打卡、心情打卡、AI 角色推荐、今日破冰话题、最近手账
- **AI 朋友**：4 个性格角色，独立聊天页，快捷回复建议，对话按浏览器会话保存
- **破冰实验室**：话题抽卡与收藏、场景开场白生成（自然 / 幽默 / 礼貌）、社交情景模拟与温和点评
- **心情手账**：每日心情与日记、5 天成长任务、贴纸收藏册、连续记录与心情总结

## 技术栈

- 前端：Vue 3 + Vite + Vue Router（纯手写 CSS 实现纸张质感）
- 后端：Django + SQLite（Django Session 区分访客，无登录）

## 本地启动

### 1. 后端（端口 8000）

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe manage.py migrate
.venv\Scripts\python.exe manage.py seed
.venv\Scripts\python.exe manage.py runserver
```

首次运行会创建 `backend/db.sqlite3` 并写入角色、话题卡与成长任务。

### 2. 前端（端口 5173）

```powershell
cd frontend
npm install
npm run dev
```

打开 http://localhost:5173 。Vite 会把 `/api` 代理到 `http://127.0.0.1:8000`，因此无需额外跨域配置。

## 接入 DeepSeek 大模型

不配置也能用，聊天会走本地规则引擎；配置后自动切换到 DeepSeek。

```powershell
cd backend
Copy-Item .env.example .env
# 编辑 .env，填入 LLM_API_KEY=sk-xxxx
```

重启后端即可生效。Key 只保存在服务端 `.env`，该文件已被 `.gitignore` 排除。调用失败（网络、额度、Key 错误）会自动回退本地回复，不会让聊天中断。

## 语音对话

语音功能只在 AI 聊天页：

- 点麦克风说话，浏览器实时转文字；开启「⚡ 自动发送」后说完直接寄出
- AI 文字回复出现的同时自动播放语音，没有单独的朗读按钮
- 语音合成使用 edge-tts 的「晓晓」神经音色，温柔自然，接近真人；微软服务不可用时自动用百度女声兜底，仍失败才回退浏览器音色
- 推荐 Chrome / Edge，首次使用需允许麦克风权限
- edge-tts 需要访问微软语音服务；语音识别依赖浏览器的语音服务（Chrome 需联网）

## 一键部署上线（Docker + Render）

仓库已经包含生产部署所需文件：`Dockerfile`（多阶段构建）、`render.yaml`（Render Blueprint）、`backend/docker-entrypoint.sh`。容器启动时自动执行数据库迁移、写入种子数据、收集静态文件，并由 gunicorn 对外提供服务；前端由 Django 同源托管，无需单独部署。

### Render 部署步骤

1. 把代码推送到 GitHub（本仓库默认分支 `main`）。
2. 打开 [Render Dashboard](https://dashboard.render.com/)，点 **New → Blueprint**，选择本仓库。
3. Render 会自动读取 `render.yaml`，创建名为 `paper-letter` 的 Web 服务。
4. 在环境变量里填写 `LLM_API_KEY`（DeepSeek Key），其余变量已有默认值。
5. 点 **Apply / Deploy**，等待构建完成，访问分配的 `https://xxx.onrender.com` 即可。

首次部署完成后，`/api/ai/status/` 会返回模型状态，可作为健康检查地址。代码后续推送到 `main` 会自动重新部署。

### 部署用的环境变量

| 变量 | 说明 |
| --- | --- |
| `SECRET_KEY` | Django 密钥，Render 会自动生成 |
| `LLM_API_KEY` | DeepSeek Key，仅在平台后台填写，不要写进仓库 |
| `LLM_BASE_URL` / `LLM_MODEL` | 默认 `https://api.deepseek.com` / `deepseek-chat` |
| `DEBUG` | 线上固定为 `0`，开启安全 Cookie、HSTS 等 |
| `ALLOWED_HOSTS` | 自定义域名时用逗号分隔追加；Render 域名会自动识别 |
| `TTS_ENABLED` / `TTS_PROVIDER` | 语音合成开关与提供方（`auto` 会先试 edge-tts） |
| `DB_PATH` | SQLite 文件路径，默认容器内 `/app/db.sqlite3` |

> Render 免费实例的磁盘不持久，重新部署或实例重启后手账、聊天记录会重置（角色、话题、任务由种子数据自动恢复）。需要长期保存数据时，改用付费磁盘并把 `DB_PATH` 指到挂载目录，或换成 Postgres。

### 其他平台

任何支持 Docker 的平台都可以直接用仓库根目录的 `Dockerfile` 部署，只需注入上表中的环境变量、暴露 `PORT`。本地想模拟生产环境可执行：

```powershell
cd frontend; npm run build
cd ..\backend
Remove-Item -Recurse -Force frontend_dist -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force ..\frontend\dist frontend_dist
$env:DEBUG="0"; $env:SECRET_KEY="local-test"; $env:ALLOWED_HOSTS="127.0.0.1"
.venv\Scripts\python.exe manage.py migrate
.venv\Scripts\python.exe manage.py seed
.venv\Scripts\python.exe manage.py collectstatic --noinput
.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8001
```

## 目录

```text
backend/
  config/           Django 配置
  api/
    models.py       角色、话题、任务、日记、聊天、收藏
    views.py        JSON 接口
    content.py      模拟 AI 的回复 / 开场白 / 点评引擎
    management/commands/seed.py  种子数据
frontend/
  src/
    views/          首页、AI 朋友、聊天、破冰、手账
    api.js          接口封装
    style.css       手账视觉系统
```

## 后续可接

- 用户体系与数据持久化（当前依赖 Session，清除 Cookie 后记录会重置，线上 SQLite 也不持久）
- 收藏夹页面、每周回顾长图
