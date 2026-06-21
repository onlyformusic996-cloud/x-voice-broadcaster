const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const DEFAULT_STORE = {
  watchedUsers: [],
  seenTweetIds: [],
  tweetHistory: [],
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore() {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    return structuredClone(DEFAULT_STORE);
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      watchedUsers: Array.isArray(parsed.watchedUsers) ? parsed.watchedUsers : [],
      seenTweetIds: Array.isArray(parsed.seenTweetIds) ? parsed.seenTweetIds : [],
      tweetHistory: Array.isArray(parsed.tweetHistory) ? parsed.tweetHistory : [],
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

function saveStore(store) {
  ensureDataDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function normalizeUsername(username) {
  return String(username || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();
}

function getWatchedUsers(defaultUsers = []) {
  const store = loadStore();
  if (store.watchedUsers.length === 0 && defaultUsers.length > 0) {
    store.watchedUsers = defaultUsers.map(normalizeUsername);
    saveStore(store);
  }
  return store.watchedUsers;
}

function addWatchedUser(username) {
  const normalized = normalizeUsername(username);
  if (!normalized) {
    throw new Error('Username is required');
  }

  const store = loadStore();
  if (store.watchedUsers.includes(normalized)) {
    return store.watchedUsers;
  }

  store.watchedUsers.push(normalized);
  saveStore(store);
  return store.watchedUsers;
}

function removeWatchedUser(username) {
  const normalized = normalizeUsername(username);
  const store = loadStore();
  store.watchedUsers = store.watchedUsers.filter((u) => u !== normalized);
  saveStore(store);
  return store.watchedUsers;
}

function hasSeenTweet(tweetId) {
  const store = loadStore();
  return store.seenTweetIds.includes(String(tweetId));
}

function markTweetSeen(tweetId) {
  const store = loadStore();
  const id = String(tweetId);
  if (!store.seenTweetIds.includes(id)) {
    store.seenTweetIds.unshift(id);
    store.seenTweetIds = store.seenTweetIds.slice(0, 5000);
    saveStore(store);
  }
}

function addTweetToHistory(tweet) {
  const store = loadStore();
  store.tweetHistory.unshift(tweet);
  store.tweetHistory = store.tweetHistory.slice(0, 200);
  saveStore(store);
  return store.tweetHistory;
}

function getTweetHistory(limit = 50) {
  const store = loadStore();
  return store.tweetHistory.slice(0, limit);
}

module.exports = {
  getWatchedUsers,
  addWatchedUser,
  removeWatchedUser,
  hasSeenTweet,
  markTweetSeen,
  addTweetToHistory,
  getTweetHistory,
  normalizeUsername,
};
