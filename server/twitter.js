const { X_BEARER_TOKEN } = require('./config');

const API_BASE = 'https://api.x.com/2';

async function twitterFetch(path, options = {}) {
  if (!X_BEARER_TOKEN) {
    throw new Error('X_BEARER_TOKEN is not configured');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${X_BEARER_TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`X API ${response.status}: ${body.slice(0, 300)}`);
  }

  return response.json();
}

async function getUserByUsername(username) {
  const data = await twitterFetch(
    `/users/by/username/${encodeURIComponent(username)}?user.fields=profile_image_url,name`
  );
  return data.data;
}

async function getLatestTweets(userId, username, sinceId) {
  const params = new URLSearchParams({
    max_results: '5',
    'tweet.fields': 'created_at,author_id',
    exclude: 'retweets,replies',
  });

  if (sinceId) {
    params.set('since_id', sinceId);
  }

  const data = await twitterFetch(`/users/${userId}/tweets?${params}`);
  const tweets = data.data || [];

  return tweets.map((tweet) => ({
    id: tweet.id,
    username,
    text: tweet.text,
    createdAt: tweet.created_at,
    url: `https://x.com/${username}/status/${tweet.id}`,
  }));
}

async function resolveUserIds(usernames) {
  const resolved = {};

  for (const username of usernames) {
    try {
      const user = await getUserByUsername(username);
      if (user) {
        resolved[username] = user.id;
      }
    } catch (err) {
      console.error(`[twitter] Failed to resolve @${username}:`, err.message);
    }
  }

  return resolved;
}

function buildStreamRule(usernames) {
  return usernames.map((u) => `from:${u}`).join(' OR ');
}

async function updateStreamRules(usernames) {
  const ruleValue = buildStreamRule(usernames);
  if (!ruleValue) {
    return;
  }

  const existing = await twitterFetch('/tweets/search/stream/rules');
  const ruleIds = (existing.data || []).map((rule) => rule.id);

  const payload = { add: [{ value: ruleValue, tag: 'watched-influencers' }] };
  if (ruleIds.length > 0) {
    payload.delete = { ids: ruleIds };
  }

  await twitterFetch('/tweets/search/stream/rules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

async function startFilteredStream(usernames, onTweet, onError) {
  await updateStreamRules(usernames);

  const response = await fetch(`${API_BASE}/tweets/search/stream?tweet.fields=created_at&expansions=author_id&user.fields=username`, {
    headers: { Authorization: `Bearer ${X_BEARER_TOKEN}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Stream connection failed ${response.status}: ${body.slice(0, 300)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  console.log('[twitter] Filtered stream connected');

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\r\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }

      try {
        const payload = JSON.parse(line);
        const tweet = payload.data;
        const users = payload.includes?.users || [];
        const author = users.find((u) => u.id === tweet.author_id);
        const username = author?.username || 'unknown';

        onTweet({
          id: tweet.id,
          username,
          text: tweet.text,
          createdAt: tweet.created_at,
          url: `https://x.com/${username}/status/${tweet.id}`,
        });
      } catch (err) {
        onError?.(err);
      }
    }
  }
}

function startPolling(usernames, onTweet, intervalSec) {
  const latestByUser = {};
  let running = false;
  let seeded = false;

  async function pollOnce(isSeedPass = false) {
    if (running) {
      return;
    }
    running = true;

    try {
      for (const username of usernames) {
        try {
          const user = await getUserByUsername(username);
          if (!user) {
            continue;
          }

          const sinceId = latestByUser[username];
          const tweets = await getLatestTweets(user.id, username, sinceId);

          if (tweets.length > 0) {
            latestByUser[username] = tweets[0].id;
          }

          if (isSeedPass) {
            continue;
          }

          for (const tweet of tweets.reverse()) {
            onTweet(tweet);
          }
        } catch (err) {
          console.error(`[twitter] Poll failed for @${username}:`, err.message);
        }
      }
    } finally {
      running = false;
    }
  }

  async function bootstrap() {
    await pollOnce(true);
    seeded = true;
    pollOnce(false);
  }

  bootstrap();
  const timer = setInterval(() => {
    if (seeded) {
      pollOnce(false);
    }
  }, intervalSec * 1000);

  return () => clearInterval(timer);
}

module.exports = {
  getUserByUsername,
  getLatestTweets,
  resolveUserIds,
  startFilteredStream,
  startPolling,
};
