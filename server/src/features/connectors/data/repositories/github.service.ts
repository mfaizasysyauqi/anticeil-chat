import { env } from '../../../../core/config/env';

export async function exchangeGitHubOAuthCode(code: string, redirectUri?: string) {
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.github.clientId(),
      client_secret: env.github.clientSecret(),
      code,
      redirect_uri: redirectUri || env.github.callbackUrl(),
    }),
  });
  const tokenJson = (await tokenRes.json()) as any;
  const accessToken = tokenJson?.access_token as string | undefined;
  if (!accessToken) {
    throw new Error(tokenJson?.error_description || 'Gagal memperoleh access token GitHub');
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'anticeil-chat-api',
    },
  });
  const ghUser = (await userRes.json()) as any;
  if (!userRes.ok || !ghUser?.login) {
    throw new Error(ghUser?.message || 'Gagal membaca profil user GitHub');
  }

  return {
    accessToken,
    login: ghUser.login as string,
    name: (ghUser.name || ghUser.login) as string,
    avatarUrl: ghUser.avatar_url as string | undefined,
    htmlUrl: ghUser.html_url as string | undefined,
    bio: ghUser.bio as string | undefined,
    publicRepos: typeof ghUser.public_repos === 'number' ? ghUser.public_repos : undefined,
  };
}

function assertSafeGitHubSegment(value: string, fieldName: string): string {
  const clean = String(value || '').trim();
  if (!clean || clean === '.' || clean === '..' || !/^[A-Za-z0-9._-]+$/.test(clean)) {
    throw Object.assign(new Error(`Parameter ${fieldName} tidak valid.`), { statusCode: 400 });
  }
  return encodeURIComponent(clean);
}

function sanitizeGitHubRepoPath(rawPath?: string): string {
  const clean = String(rawPath || '').trim().replace(/^\/+/, '');
  if (!clean) return '';
  const segments = clean.split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || seg.includes('\\') || seg.includes('\0')) {
      throw Object.assign(new Error('Parameter path tidak valid.'), { statusCode: 400 });
    }
  }
  return segments.map((seg) => encodeURIComponent(seg)).join('/');
}

export async function runGitHubMcpAction(
  accessToken: string,
  params: {
    action?: string;
    owner?: string;
    repo?: string;
    path?: string;
    query?: string;
    title?: string;
    body?: string;
  }
) {
  const action = params.action || 'list_repos';
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (action === 'list_repos') {
    const r = await fetch('https://api.github.com/user/repos?sort=updated&per_page=15', { headers });
    const list = (await r.json()) as any[];
    return (Array.isArray(list) ? list : []).map((it) => ({
      fullName: it.full_name,
      private: it.private,
      description: it.description,
      url: it.html_url,
      defaultBranch: it.default_branch,
    }));
  }

  if (action === 'search_code') {
    let q = String(params.query || '');
    if (params.owner && params.repo) {
      assertSafeGitHubSegment(params.owner, 'owner');
      assertSafeGitHubSegment(params.repo, 'repo');
      q = `${q} repo:${params.owner.trim()}/${params.repo.trim()}`;
    }
    const r = await fetch(`https://api.github.com/search/code?q=${encodeURIComponent(q)}&per_page=10`, { headers });
    const d = (await r.json()) as any;
    return (d?.items || []).map((i: any) => ({
      name: i.name,
      path: i.path,
      repo: i.repository?.full_name,
      url: i.html_url,
    }));
  }

  if (!params.owner || !params.repo) {
    throw Object.assign(new Error('Parameter owner dan repo wajib diisi.'), { statusCode: 400 });
  }
  const safeOwner = assertSafeGitHubSegment(params.owner, 'owner');
  const safeRepo = assertSafeGitHubSegment(params.repo, 'repo');

  if (action === 'get_file_contents') {
    const safePath = sanitizeGitHubRepoPath(params.path);
    const r = await fetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/contents/${safePath}`,
      { headers }
    );
    const d = (await r.json()) as any;
    const decoded =
      d?.content && d?.encoding === 'base64' ? Buffer.from(d.content, 'base64').toString('utf8') : undefined;
    return { name: d?.name, path: d?.path, content: decoded ?? d };
  }

  if (action === 'list_issues') {
    const r = await fetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/issues?state=open&per_page=15`,
      { headers }
    );
    const list = (await r.json()) as any[];
    return (Array.isArray(list) ? list : []).map((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      url: i.html_url,
    }));
  }

  if (action === 'create_issue') {
    const r = await fetch(`https://api.github.com/repos/${safeOwner}/${safeRepo}/issues`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: params.title || 'New Issue', body: params.body || '' }),
    });
    const d = (await r.json()) as any;
    return { number: d?.number, title: d?.title, url: d?.html_url };
  }

  if (action === 'list_pull_requests') {
    const r = await fetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/pulls?state=open&per_page=15`,
      { headers }
    );
    const list = (await r.json()) as any[];
    return (Array.isArray(list) ? list : []).map((p) => ({
      number: p.number,
      title: p.title,
      state: p.state,
      url: p.html_url,
    }));
  }

  throw Object.assign(new Error(`Action MCP GitHub tidak dikenal: ${action}`), { statusCode: 400 });
}
