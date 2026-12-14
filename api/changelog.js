const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos em memória
const MAJOR_VERSION_REGEX = /^v?(\d+\.\d+\.0)(?:\s*(?:—|–|-|:)\s*(.*))?$/i;

let memoryCache = {
  repo: null,
  timestamp: 0,
  updates: null
};

function resolveRepoSlug() {
  if (process.env.GITHUB_REPO && process.env.GITHUB_REPO.includes('/')) {
    return process.env.GITHUB_REPO.trim();
  }
  if (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG) {
    return `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`;
  }
  return 'ArthurKimura64/matar-ou-morrer';
}

function cleanCommitTitle(rawTitle, version) {
  const cleaned = String(rawTitle || '')
    .replace(/^\*+|\*+$/g, '')
    .trim();
  return cleaned || `Atualização v${version}`;
}

function parseMajorCommits(commits) {
  if (!Array.isArray(commits)) return [];

  const seenVersions = new Set();
  const updates = [];

  for (const item of commits) {
    const rawMessage = String(item?.commit?.message || '').replace(/\r\n/g, '\n').trim();
    if (!rawMessage) continue;

    const [firstLine, ...restLines] = rawMessage.split('\n');
    const match = firstLine.trim().match(MAJOR_VERSION_REGEX);
    if (!match) continue;

    const version = match[1];
    if (seenVersions.has(version)) continue;
    seenVersions.add(version);

    const title = cleanCommitTitle(match[2], version);
    const body = restLines.join('\n').trim();

    updates.push({
      sha: String(item.sha || '').slice(0, 7),
      version,
      title,
      date: item?.commit?.author?.date || item?.commit?.committer?.date || null,
      body,
      url: item?.html_url || null
    });

    if (updates.length >= 10) break;
  }

  return updates;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const repo = resolveRepoSlug();
  const now = Date.now();

  if (memoryCache.repo === repo && memoryCache.updates && now - memoryCache.timestamp < CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).json({ repo, updates: memoryCache.updates, cached: true });
  }

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'kill-or-die-changelog'
    };

    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const ghRes = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=100`, {
      headers
    });

    if (!ghRes.ok) {
      // Se tiver cache antigo em memória, devolve ele em vez de quebrar a UI
      if (memoryCache.repo === repo && memoryCache.updates) {
        return res.status(200).json({ repo, updates: memoryCache.updates, stale: true });
      }
      return res.status(ghRes.status === 404 ? 404 : 502).json({
        error:
          ghRes.status === 404
            ? `Repositório "${repo}" não encontrado. Configure GITHUB_REPO no .env se o nome no GitHub for diferente.`
            : 'Não foi possível consultar as atualizações no GitHub agora.'
      });
    }

    const commits = await ghRes.json();
    const updates = parseMajorCommits(commits);

    memoryCache = { repo, timestamp: now, updates };

    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).json({ repo, updates });
  } catch (err) {
    console.error('Erro ao buscar changelog no GitHub:', err);
    if (memoryCache.repo === repo && memoryCache.updates) {
      return res.status(200).json({ repo, updates: memoryCache.updates, stale: true });
    }
    return res.status(500).json({ error: 'Erro interno ao carregar notas de atualização.' });
  }
};
