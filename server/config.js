require('dotenv').config();

const PORT = Number(process.env.PORT) || 3000;
const POLL_INTERVAL_SEC = Number(process.env.POLL_INTERVAL_SEC) || 90;

const rawMode = (process.env.MONITOR_MODE || 'mock').toLowerCase();
const MONITOR_MODE = ['mock', 'poll', 'stream'].includes(rawMode) ? rawMode : 'mock';

const X_BEARER_TOKEN = process.env.X_BEARER_TOKEN?.trim() || '';

const DEFAULT_WATCHED_USERS = ['elonmusk', 'naval', 'sama'];

module.exports = {
  PORT,
  POLL_INTERVAL_SEC,
  MONITOR_MODE,
  X_BEARER_TOKEN,
  DEFAULT_WATCHED_USERS,
  hasTwitterToken: Boolean(X_BEARER_TOKEN),
};
