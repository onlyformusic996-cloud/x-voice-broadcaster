# X Voice Broadcaster

实时监控 X (Twitter) 大V发帖，并在网页中自动语音播报。

## 功能

- 关注列表管理（增删大V）
- WebSocket 实时推送新帖
- 浏览器语音播报（Web Speech API）
- 三种监听模式：`mock` / `poll` / `stream`
- 帖子去重与历史记录

## 快速开始

```bash
npm install
cp .env.example .env
npm start
```

浏览器打开 http://localhost:3000

默认 `MONITOR_MODE=mock`，无需 API Key 即可体验模拟发帖。

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `X_BEARER_TOKEN` | X API Bearer Token | 空 |
| `PORT` | 服务端口 | `3000` |
| `MONITOR_MODE` | `mock` / `poll` / `stream` | `mock` |
| `POLL_INTERVAL_SEC` | 轮询间隔（秒） | `90` |

## 接入 X API

1. 在 [developer.x.com](https://developer.x.com) 创建应用
2. 获取 Bearer Token 并写入 `.env`
3. 设置 `MONITOR_MODE=poll` 或 `stream`
4. 重启服务

## 技术栈

- Node.js + Express
- WebSocket (`ws`)
- 原生 HTML / CSS / JavaScript

## 部署到 Render（推荐）

仓库已包含 `render.yaml`，支持 Node.js + WebSocket。

### 一键部署

1. 打开 [Render Dashboard](https://dashboard.render.com)
2. 点击 **New +** → **Blueprint**
3. 连接 GitHub 仓库：`onlyformusic996-cloud/x-voice-broadcaster`
4. 确认服务配置后点击 **Apply**
5. 部署完成后，Render 会给你一个公网地址，例如：
   `https://x-voice-broadcaster.onrender.com`

### 环境变量（Render 控制台 → Environment）

| 变量 | 说明 |
|------|------|
| `MONITOR_MODE` | `mock` / `poll` / `stream` |
| `X_BEARER_TOKEN` | X API Token（接真实数据时填写） |
| `POLL_INTERVAL_SEC` | 轮询间隔，默认 `90` |

### 注意事项

- **免费版** 15 分钟无访问会休眠，首次打开需等待约 30–60 秒唤醒
- 休眠后 WebSocket 会断开，刷新页面即可重连
- 关注列表存在容器临时磁盘，重新部署后会重置

### 其他平台

也可部署到 [Railway](https://railway.app) 或 [Fly.io](https://fly.io)，启动命令均为 `npm start`。

## License

MIT
