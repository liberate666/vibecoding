# 纸间来信 · Between the Lines

一个手账风格的 AI 社交陪伴与破冰练习网站：Vue 3 前端 + Node.js 后端。线上地址：https://37mfrw23l19nbpfwobm.traesite.cn

## 已实现

- **首页**：今日欢迎语、社交任务打卡、心情打卡、AI 角色推荐、今日破冰话题、最近手账
- **AI 朋友**：4 个性格角色，独立聊天页，快捷回复建议，对话按浏览器会话保存
- **破冰实验室**：话题抽卡与收藏、场景开场白生成（自然 / 幽默 / 礼貌）、社交情景模拟与温和点评
- **心情手账**：每日心情与日记、5 天成长任务、贴纸收藏册、连续记录与心情总结
- **语音**：浏览器麦克风输入，AI 文字回复同时自动播放温柔女声

## 技术栈

- 前端：Vue 3 + Vite + Vue Router（纯手写 CSS 实现纸张质感）
- 后端：Node.js 20，零第三方依赖（`node:http` + `fetch`），JSON 文件存储
- 大模型：DeepSeek OpenAI 兼容接口，未配置或调用失败时自动回退本地规则引擎

## 本地启动

### 1. 后端（端口 8000）

```powershell
node server/src/server.js
```

可选环境变量：

```powershell
$env:PORT="8000"
$env:LLM_API_KEY="sk-xxxx"
```

本地开发时也会自动读取 `backend/.env` 中的 `LLM_API_KEY`，方便沿用已有配置。

### 2. 前端（端口 5173）

```powershell
cd frontend
npm install
npm run dev
```

打开 http://localhost:5173 。Vite 会把 `/api` 代理到 `http://127.0.0.1:8000`。

## 接入 DeepSeek

在 `backend/.env` 或运行环境里配置 `LLM_API_KEY=sk-xxxx` 即可；Key 只保存在服务端，不进仓库。调用失败（网络、额度、Key 错误）会自动回退本地回复，不会让聊天中断。

## 语音

- 点麦克风说话，浏览器实时转文字；开启「⚡ 自动发送」后说完直接寄出
- AI 文字回复出现的同时自动播放语音，没有单独的朗读按钮
- 四个角色分别使用不同声线：小满（甜美）、橘子（御姐）、林间（大叔）、阿屿（青年）
- 优先调用微软神经音色，失败时自动回退百度女声，仍失败才用浏览器自带音色
- 推荐 Chrome / Edge，首次使用需允许麦克风权限

## 目录

```text
server/
  src/
    server.js       HTTP 服务与全部 JSON 接口
    content.js      本地规则回复 / 开场白 / 点评引擎
    llm.js          DeepSeek 调用与角色提示词
    tts.js          百度女声语音合成
    seed.js         角色、话题卡、任务种子数据
    store.js        会话与手账的 JSON 存储
frontend/
  src/
    views/          首页、AI 朋友、聊天、破冰、手账
    api.js          接口封装
    style.css       手账视觉系统
backend/            旧 Django 版后端（已由 server/ 取代，保留备查）
```

## 数据说明

会话、聊天和手账保存在运行实例的临时目录中，重新部署或实例重启后会重置；角色、话题与任务由内置种子数据恢复。需要长期保存时，应改用外部数据库。

## 后续可接

- 用户体系与持久化数据库
- 收藏夹页面、每周回顾长图
