const formatNumber = value => new Intl.NumberFormat('en').format(value);

async function loadStats() {
  try {
    const scratch = await fetch('https://api.scratch.mit.edu/users/FRIDAY147').then(r => r.ok ? r.json() : null);
    if (scratch) {
      document.getElementById('scratchFollowers').textContent = formatNumber(scratch.stats?.followers ?? 0);
    }

    const projects = await fetch('https://api.scratch.mit.edu/users/FRIDAY147/projects?limit=40&offset=0').then(r => r.ok ? r.json() : []);
    if (Array.isArray(projects) && projects.length) {
      const total = projects.reduce((sum, project) => sum + (project.stats?.views ?? 0), 0);
      document.getElementById('scratchViews').textContent = formatNumber(total);
      document.getElementById('combinedViews').textContent = formatNumber(total);
    }
  } catch (error) {
    console.info('Scratch public stats could not be loaded:', error);
  }

  const fallback = '—';
  ['scratchFollowers', 'scratchViews', 'itchViews', 'combinedViews', 'messageRecord'].forEach(id => {
    const element = document.getElementById(id);
    if (!element.textContent || element.textContent === fallback) element.textContent = 'N/A';
  });
}

loadStats();

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: .12 });

document.querySelectorAll('.project-card, .achievement-list article, .stat-card').forEach(element => observer.observe(element));
