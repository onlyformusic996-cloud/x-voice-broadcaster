const http = require('http');
const path = require('path');
const express = require('express');
const { WebSocketServer } = require('ws');

const {
  PORT,
  POLL_INTERVAL_SEC,
  MONITOR_MODE,
  DEFAULT_WATCHED_USERS,
  hasTwitterToken,
} = require('./config');

const store = require('./store');
const twitter = require('./twitter');
const { startMockFeed } = require('./mock');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const clients = new Set();
let stopMonitor = null;
let monitorStatus = {
  mode: MONITOR_MODE,
  connected: false,
  lastError: null,
  watchedCount: 0,
};

function broadcast(message) {
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.readyState === 1) {
      client.send(payload);
    }
  }
}

function handleNewTweet(tweet) {
  if (store.hasSeenTweet(tweet.id)) {
    return;
  }

  store.markTweetSeen(tweet.id);
  store.addTweetToHistory(tweet);

  console.log(`[tweet] @${tweet.username}: ${tweet.text.slice(0, 80)}`);

  broadcast({
    type: 'new_tweet',
    data: tweet,
  });
}

function stopCurrentMonitor() {
  if (typeof stopMonitor === 'function') {
    stopMonitor();
    stopMonitor = null;
  }
  monitorStatus.connected = false;
}

async function startMonitor() {
  stopCurrentMonitor();

  const watchedUsers = store.getWatchedUsers(DEFAULT_WATCHED_USERS);
  monitorStatus.watchedCount = watchedUsers.length;
  monitorStatus.lastError = null;

  const effectiveMode = MONITOR_MODE === 'mock' || !hasTwitterToken ? 'mock' : MONITOR_MODE;

  if (effectiveMode === 'mock') {
    monitorStatus.mode = 'mock';
    stopMonitor = startMockFeed(handleNewTweet, watchedUsers);
    monitorStatus.connected = true;
    console.log('[monitor] Running in mock mode');
    return;
  }

  if (effectiveMode === 'stream') {
    monitorStatus.mode = 'stream';
    let retryDelay = 5000;

    const connectStream = async () => {
      try {
        await twitter.startFilteredStream(
          watchedUsers,
          handleNewTweet,
          (err) => console.error('[twitter] Stream parse error:', err.message)
        );
      } catch (err) {
        monitorStatus.lastError = err.message;
        monitorStatus.connected = false;
        console.error('[twitter] Stream disconnected:', err.message);
        console.log(`[twitter] Reconnecting in ${retryDelay / 1000}s...`);
        setTimeout(connectStream, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 60000);
        return;
      }

      retryDelay = 5000;
      connectStream();
    };

    connectStream();
    monitorStatus.connected = true;
    console.log('[monitor] Running in stream mode');
    return;
  }

  monitorStatus.mode = 'poll';
  stopMonitor = twitter.startPolling(watchedUsers, handleNewTweet, POLL_INTERVAL_SEC);
  monitorStatus.connected = true;
  console.log(`[monitor] Running in poll mode (every ${POLL_INTERVAL_SEC}s)`);
}

function restartMonitor() {
  startMonitor().catch((err) => {
    monitorStatus.lastError = err.message;
    console.error('[monitor] Failed to start:', err.message);
  });
}

app.get('/api/status', (_req, res) => {
  res.json({
    ...monitorStatus,
    hasTwitterToken,
    pollIntervalSec: POLL_INTERVAL_SEC,
    watchedUsers: store.getWatchedUsers(DEFAULT_WATCHED_USERS),
  });
});

app.get('/api/users', (_req, res) => {
  res.json({ users: store.getWatchedUsers(DEFAULT_WATCHED_USERS) });
});

app.post('/api/users', (req, res) => {
  try {
    const { username } = req.body;
    const users = store.addWatchedUser(username);
    restartMonitor();
    broadcast({ type: 'users_updated', data: { users } });
    res.json({ users });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/users/:username', (req, res) => {
  const users = store.removeWatchedUser(req.params.username);
  restartMonitor();
  broadcast({ type: 'users_updated', data: { users } });
  res.json({ users });
});

app.get('/api/tweets', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  res.json({ tweets: store.getTweetHistory(limit) });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, mode: monitorStatus.mode, connected: monitorStatus.connected });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  clients.add(ws);

  ws.send(JSON.stringify({
    type: 'init',
    data: {
      status: monitorStatus,
      users: store.getWatchedUsers(DEFAULT_WATCHED_USERS),
      tweets: store.getTweetHistory(30),
    },
  }));

  ws.on('close', () => {
    clients.delete(ws);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  X Voice Broadcaster running on port ${PORT}\n`);
  restartMonitor();
});

process.on('SIGINT', () => {
  stopCurrentMonitor();
  process.exit(0);
});
