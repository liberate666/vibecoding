# 纸间来信 · Between the Lines

一个手账风格的 AI 社交陪伴与破冰练习网站。Vue 3 + Django 初始版本，AI 为本地规则模拟，无需 API Key 即可完整体验。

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

- 把 `api/content.py` 的规则回复替换为真实大模型调用（API Key 放服务端）
- 用户体系与数据持久化（当前依赖 Session，清除 Cookie 后记录会重置）
- 收藏夹页面、每周回顾长图、语音输入
