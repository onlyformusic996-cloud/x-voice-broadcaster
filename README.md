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

## 部署说明

本项目包含 WebSocket 后端，**GitHub Pages 无法直接运行完整服务**。

推荐部署平台：

- [Render](https://render.com)
- [Railway](https://railway.app)
- [Fly.io](https://fly.io)

部署时设置环境变量 `X_BEARER_TOKEN` 和 `MONITOR_MODE`，并确保平台支持 WebSocket。

## License

MIT
