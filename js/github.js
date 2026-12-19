import { GITHUB_USERNAME, FEATURED_PROJECTS, FALLBACK_USER, FALLBACK_REPOS } from './data.js';

const CACHE_KEY = 'nismo_portfolio_gh_v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function inferCategory(repo) {
  const curated = FEATURED_PROJECTS[repo.name];
  if (curated) return curated.category;
  const text = `${repo.name} ${repo.description || ''} ${repo.language || ''}`.toLowerCase();
  if (/(esp32|stm32|arduino|avr|nrf24|ecu|oled|embedded|morse|blink|steer)/.test(text)) return 'embedded';
  if (/(hypr|waybar|fastfetch|dotfiles|linux|cli|pdf|wifi|shell)/.test(text)) return 'linux';
  return 'fullstack';
}

function enrichRepo(repo) {
  const curated = FEATURED_PROJECTS[repo.name] || {};
  const category = inferCategory(repo);
  const defaultMode = category === 'embedded' ? 'rf' : category === 'linux' ? 'hypr' : 'net';

  return {
    name: repo.name,
    description: curated.tagline || repo.description || 'Systems & software engineering repository',
    language: repo.language || (curated.stack?.[0] ?? 'Code'),
    stars: repo.stargazers_count ?? 0,
    pushed: (repo.pushed_at || '').slice(0, 10) || '2026',
    url: repo.html_url || `https://github.com/${GITHUB_USERNAME}/${repo.name}`,
    homepage: repo.homepage || '',
    featured: Boolean(curated.featured),
    category,
    telemetryMode: curated.telemetryMode || defaultMode,
    telemetryLabel: curated.telemetryLabel || `${(repo.language || 'SYS').toUpperCase()} RUNTIME // TELEMETRY`,
    stack: curated.stack || [repo.language || 'Code', 'Git'],
    highlights: curated.highlights || [
      repo.description || 'Public open-source repository on GitHub.',
      `Primary implementation language: ${repo.language || 'Multi-language'}.`,
      `Last active commit pushed on ${(repo.pushed_at || '2026').slice(0, 10)}.`
    ],
    diagram: curated.diagram || `[Source: ${repo.name}] ──► [${repo.language || 'Runtime'}] ──► [Output]`
  };
}

function mergeAndSort(rawRepos) {
  const filtered = rawRepos.filter(r => !r.fork && r.name !== GITHUB_USERNAME);
  const enriched = filtered.map(enrichRepo);

  // Featured first (in curated order), then by most recently pushed
  const curatedOrder = Object.keys(FEATURED_PROJECTS);
  enriched.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.featured && b.featured) {
      return curatedOrder.indexOf(a.name) - curatedOrder.indexOf(b.name);
    }
    return b.pushed.localeCompare(a.pushed);
  });
  return enriched;
}

export function getInitialGitHubState() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.user && Array.isArray(cached.repos)) {
      return {
        user: cached.user,
        repos: mergeAndSort(cached.repos),
        isLive: Date.now() - cached.ts < CACHE_TTL_MS,
        fromCache: true
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    user: FALLBACK_USER,
    repos: mergeAndSort(FALLBACK_REPOS),
    isLive: false,
    fromCache: false
  };
}

export async function syncGitHubLive() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return {
        user: cached.user,
        repos: mergeAndSort(cached.repos),
        isLive: true
      };
    }
  } catch {
    // ignore
  }

  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, { headers: { Accept: 'application/vnd.github+json' } }),
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=100`, { headers: { Accept: 'application/vnd.github+json' } })
  ]);

  if (!userRes.ok || !reposRes.ok) {
    throw new Error(`GitHub API ${userRes.status}/${reposRes.status}`);
  }

  const [user, repos] = await Promise.all([userRes.json(), reposRes.json()]);

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), user, repos }));
  } catch {
    // ignore quota
  }

  return {
    user,
    repos: mergeAndSort(repos),
    isLive: true
  };
}
