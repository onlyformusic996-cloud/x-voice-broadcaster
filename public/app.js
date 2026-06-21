const connectionStatusEl = document.getElementById('connectionStatus');
const monitorModeEl = document.getElementById('monitorMode');
const userListEl = document.getElementById('userList');
const tweetFeedEl = document.getElementById('tweetFeed');
const addUserForm = document.getElementById('addUserForm');
const usernameInput = document.getElementById('usernameInput');
const voiceEnabledEl = document.getElementById('voiceEnabled');
const quietHoursEnabledEl = document.getElementById('quietHoursEnabled');
const speechRateEl = document.getElementById('speechRate');
const clearFeedBtn = document.getElementById('clearFeedBtn');
const toastEl = document.getElementById('toast');

const speechQueue = [];
let speaking = false;
let ws = null;
let reconnectTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
}

function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function isQuietHours() {
  if (!quietHoursEnabledEl.checked) {
    return false;
  }
  const hour = new Date().getHours();
  return hour >= 23 || hour < 8;
}

function buildSpeechText(tweet) {
  const name = tweet.displayName || tweet.username;
  return `${name} 刚刚发帖：${tweet.text}`;
}

function processSpeechQueue() {
  if (speaking || speechQueue.length === 0 || !voiceEnabledEl.checked || isQuietHours()) {
    if (!speaking && speechQueue.length > 0 && isQuietHours()) {
      speechQueue.length = 0;
    }
    return;
  }

  if (!('speechSynthesis' in window)) {
    showToast('当前浏览器不支持语音播报');
    speechQueue.length = 0;
    return;
  }

  const text = speechQueue.shift();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = Number(speechRateEl.value);

  const voices = speechSynthesis.getVoices();
  const zhVoice = voices.find((v) => v.lang.startsWith('zh'));
  if (zhVoice) {
    utterance.voice = zhVoice;
  }

  speaking = true;
  utterance.onend = () => {
    speaking = false;
    processSpeechQueue();
  };
  utterance.onerror = () => {
    speaking = false;
    processSpeechQueue();
  };

  speechSynthesis.speak(utterance);
}

function enqueueSpeech(tweet) {
  if (!voiceEnabledEl.checked || isQuietHours()) {
    return;
  }
  speechQueue.push(buildSpeechText(tweet));
  processSpeechQueue();
}

function renderUsers(users) {
  userListEl.innerHTML = '';

  if (users.length === 0) {
    userListEl.innerHTML = '<li class="empty-state">暂无关注</li>';
    return;
  }

  for (const username of users) {
    const li = document.createElement('li');
    li.className = 'user-item';
    li.innerHTML = `
      <span>@${username}</span>
      <button type="button" data-username="${username}">移除</button>
    `;
    userListEl.appendChild(li);
  }
}

function prependTweet(tweet, isNew = true) {
  const empty = tweetFeedEl.querySelector('.empty-state');
  if (empty) {
    empty.remove();
  }

  const card = document.createElement('article');
  card.className = `tweet-card${isNew ? ' new' : ''}`;
  card.innerHTML = `
    <div class="tweet-meta">
      <span class="tweet-author">@${tweet.username}</span>
      <time>${formatTime(tweet.createdAt)}</time>
    </div>
    <p class="tweet-text"></p>
    <a class="tweet-link" href="${tweet.url}" target="_blank" rel="noopener noreferrer">查看原帖 →</a>
  `;
  card.querySelector('.tweet-text').textContent = tweet.text;

  tweetFeedEl.prepend(card);

  while (tweetFeedEl.children.length > 100) {
    tweetFeedEl.lastElementChild.remove();
  }
}

function renderHistory(tweets) {
  tweetFeedEl.innerHTML = '';
  if (!tweets.length) {
    tweetFeedEl.innerHTML = '<p class="empty-state">等待新帖子...</p>';
    return;
  }

  for (const tweet of tweets) {
    prependTweet(tweet, false);
  }
}

function updateStatus(status) {
  monitorModeEl.textContent = `模式: ${status.mode}`;

  if (status.connected) {
    connectionStatusEl.textContent = '监听中';
    connectionStatusEl.className = 'badge badge-online';
  } else {
    connectionStatusEl.textContent = '未连接';
    connectionStatusEl.className = 'badge badge-offline';
  }

  if (status.lastError) {
    showToast(status.lastError);
  }
}

function connectWebSocket() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}`);

  ws.addEventListener('open', () => {
    connectionStatusEl.textContent = '已连接';
    connectionStatusEl.className = 'badge badge-online';
  });

  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);

    if (message.type === 'init') {
      renderUsers(message.data.users);
      renderHistory(message.data.tweets);
      updateStatus(message.data.status);
      return;
    }

    if (message.type === 'new_tweet') {
      prependTweet(message.data, true);
      enqueueSpeech(message.data);
      return;
    }

    if (message.type === 'users_updated') {
      renderUsers(message.data.users);
    }
  });

  ws.addEventListener('close', () => {
    connectionStatusEl.textContent = '重连中...';
    connectionStatusEl.className = 'badge badge-offline';
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connectWebSocket, 2000);
  });
}

addUserForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) {
    return;
  }

  try {
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || '添加失败');
    }

    usernameInput.value = '';
    renderUsers(data.users);
    showToast(`已添加 @${username.replace(/^@/, '')}`);
  } catch (err) {
    showToast(err.message);
  }
});

userListEl.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-username]');
  if (!button) {
    return;
  }

  const username = button.dataset.username;
  const response = await fetch(`/api/users/${encodeURIComponent(username)}`, {
    method: 'DELETE',
  });
  const data = await response.json();
  renderUsers(data.users);
  showToast(`已移除 @${username}`);
});

clearFeedBtn.addEventListener('click', () => {
  tweetFeedEl.innerHTML = '<p class="empty-state">等待新帖子...</p>';
});

if ('speechSynthesis' in window) {
  speechSynthesis.addEventListener('voiceschanged', () => {
    processSpeechQueue();
  });
}

connectWebSocket();

fetch('/api/status')
  .then((res) => res.json())
  .then((status) => updateStatus(status))
  .catch(() => {});
