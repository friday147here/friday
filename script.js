const formatNumber = value => new Intl.NumberFormat('en').format(value);
const setText = (id, value) => {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
};

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${url}`);
  return response.json();
}

function findFollowerCount(data) {
  const candidates = [
    data?.followerCount,
    data?.followers,
    data?.statistics?.followers,
    data?.stats?.followers,
    data?.user?.followerCount,
    data?.user?.statistics?.followers,
    data?.user?.stats?.followers,
  ];
  return candidates.find(value => Number.isSafeInteger(value) && value >= 0);
}

async function loadScratchFollowers() {
  setText('scratchFollowers', 'Loading…');

  // ScratchStats aggregates profile stats into a single followerCount value.
  try {
    const stats = await getJson('https://scratchstats.org/api/stats/user/FRIDAY147');
    const followers = findFollowerCount(stats);
    if (followers !== undefined) {
      setText('scratchFollowers', formatNumber(followers));
      return;
    }
  } catch (error) {
    console.warn('Could not load follower count from ScratchStats:', error);
  }

  // Try the public Scratch profile response in case it includes a count.
  try {
    const user = await getJson('https://api.scratch.mit.edu/users/FRIDAY147');
    const followers = findFollowerCount(user);
    if (followers !== undefined) {
      setText('scratchFollowers', formatNumber(followers));
      return;
    }
  } catch (error) {
    console.warn('Could not load Scratch profile stats:', error);
  }

  // The official followers endpoint returns pages of users, not a total.
  // Count pages until the last page; stop at a safety limit rather than show
  // a misleading partial count if the account is exceptionally large.
  try {
    const pageSize = 40;
    const maxPages = 100;
    let total = 0;

    for (let page = 0; page < maxPages; page += 1) {
      const followers = await getJson(
        `https://api.scratch.mit.edu/users/FRIDAY147/followers?limit=${pageSize}&offset=${page * pageSize}`
      );
      if (!Array.isArray(followers)) throw new Error('Unexpected Scratch followers response');
      total += followers.length;
      if (followers.length < pageSize) {
        setText('scratchFollowers', formatNumber(total));
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw new Error('Follower count exceeds the safe pagination limit');
  } catch (error) {
    console.warn('Could not calculate Scratch follower count:', error);
    setText('scratchFollowers', 'Unavailable');
  }
}

async function loadScratchViews() {
  try {
    const projects = await getJson('https://api.scratch.mit.edu/users/FRIDAY147/projects?limit=40&offset=0');
    if (!Array.isArray(projects)) throw new Error('Scratch returned an unexpected projects response');

    // Project-list responses normally include views. If they do not, request
    // each public project's details separately so one missing field won't
    // prevent the rest of the stats from loading.
    const results = await Promise.all(projects.map(async project => {
      if (Number.isFinite(project.stats?.views)) return project.stats.views;
      try {
        const details = await getJson(`https://api.scratch.mit.edu/projects/${project.id}`);
        return Number.isFinite(details.stats?.views) ? details.stats.views : null;
      } catch (error) {
        console.warn(`Could not load Scratch project ${project.id}:`, error);
        return null;
      }
    }));

    const availableViews = results.filter(Number.isFinite);
    if (availableViews.length) {
      const total = availableViews.reduce((sum, views) => sum + views, 0);
      setText('scratchViews', formatNumber(total));
      // itch.io does not expose a public view-count endpoint, so don't present
      // a Scratch-only total as a combined Scratch + itch.io number.
      setText('combinedViews', 'Partial');
    } else {
      setText('scratchViews', 'Unavailable');
      setText('combinedViews', 'Unavailable');
    }
  } catch (error) {
    console.warn('Could not load Scratch projects:', error);
    setText('scratchViews', 'Unavailable');
    setText('combinedViews', 'Unavailable');
  }
}

// itch.io's creator statistics require authenticated access; Scratch does not
// expose a public message-count API. Keep those limitations explicit instead
// of displaying misleading zeros.
setText('itchViews', 'Not public');
setText('messageRecord', 'Not public');
loadScratchFollowers();
loadScratchViews();
setInterval(() => {
  loadScratchFollowers();
  loadScratchViews();
}, 5 * 60 * 1000);

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: .12 });

document.querySelectorAll('.project-card, .achievement-list article, .stat-card').forEach(element => observer.observe(element));
