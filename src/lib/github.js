// Minimal GitHub Contents API client for reading/writing one JSON file in a private repo.
const GH = (() => {
  const API = 'https://api.github.com';

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function b64decode(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function request(cfg, method, url, body) {
    const res = await fetch(API + url, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const err = new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  const fileUrl = cfg => `/repos/${cfg.owner}/${cfg.repo}/contents/${cfg.path}`;

  // Returns { data, sha }, or { data: null, sha: null } if the file doesn't exist yet.
  async function load(cfg) {
    try {
      const file = await request(cfg, 'GET', fileUrl(cfg) + `?t=${Date.now()}`);
      let content = file.content;
      if (!content) {
        // Files over 1 MB come back without inline content; fetch the blob instead.
        const blob = await request(cfg, 'GET', `/repos/${cfg.owner}/${cfg.repo}/git/blobs/${file.sha}`);
        content = blob.content;
      }
      return { data: JSON.parse(b64decode(content)), sha: file.sha };
    } catch (e) {
      if (e.status !== 404) throw e;
      // GitHub also says 404 when the token can't see the repo, so check the repo itself:
      // only treat it as "no data yet" if the repo is reachable and just missing the file.
      await request(cfg, 'GET', `/repos/${cfg.owner}/${cfg.repo}`);
      return { data: null, sha: null };
    }
  }

  // Returns the new sha. Throws an error with .conflict = true if the remote file changed.
  async function save(cfg, data, sha, message) {
    try {
      const res = await request(cfg, 'PUT', fileUrl(cfg), {
        message,
        content: b64encode(JSON.stringify(data, null, 1)),
        ...(sha ? { sha } : {}),
      });
      return res.content.sha;
    } catch (e) {
      if (e.status === 409 || e.status === 422) e.conflict = true;
      throw e;
    }
  }

  return { load, save };
})();

export default GH;
