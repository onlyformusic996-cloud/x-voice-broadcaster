const MOCK_USERS = [
  { username: 'elonmusk', name: 'Elon Musk' },
  { username: 'naval', name: 'Naval' },
  { username: 'sama', name: 'Sam Altman' },
  { username: 'paulg', name: 'Paul Graham' },
];

const MOCK_TEMPLATES = [
  'Just shipped a major update. Thoughts?',
  'The best ideas look obvious in hindsight.',
  'Building in public is the way.',
  'AI is moving faster than anyone predicted.',
  'Reminder: focus on what matters.',
  'New blog post coming tomorrow.',
  'What should we build next?',
  'Markets are noisy. Stay focused on fundamentals.',
];

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function randomDelayMs(minSec = 20, maxSec = 60) {
  const min = minSec * 1000;
  const max = maxSec * 1000;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createMockTweet() {
  const user = randomItem(MOCK_USERS);
  const text = randomItem(MOCK_TEMPLATES);
  const id = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    username: user.username,
    displayName: user.name,
    text,
    createdAt: new Date().toISOString(),
    url: `https://x.com/${user.username}/status/${id}`,
    mock: true,
  };
}

function startMockFeed(onTweet, watchedUsers) {
  let timer = null;
  let stopped = false;

  function scheduleNext() {
    if (stopped) {
      return;
    }

    timer = setTimeout(() => {
      const pool = watchedUsers.length > 0
        ? MOCK_USERS.filter((u) => watchedUsers.includes(u.username))
        : MOCK_USERS;

      const user = randomItem(pool.length > 0 ? pool : MOCK_USERS);
      const text = randomItem(MOCK_TEMPLATES);
      const id = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      onTweet({
        id,
        username: user.username,
        displayName: user.name,
        text,
        createdAt: new Date().toISOString(),
        url: `https://x.com/${user.username}/status/${id}`,
        mock: true,
      });

      scheduleNext();
    }, randomDelayMs());
  }

  console.log('[mock] Simulated tweet feed started');
  scheduleNext();

  return () => {
    stopped = true;
    if (timer) {
      clearTimeout(timer);
    }
  };
}

module.exports = {
  startMockFeed,
  MOCK_USERS,
};
