/**
 * Vercel/Netlify Serverless Function: Fetch courses from GitHub repository
 *
 * Expected env vars (set in Vercel/Netlify dashboard):
 *   GITHUB_TOKEN    - GitHub Personal Access Token (repo scope)
 *   GITHUB_OWNER    - GitHub username or org
 *   GITHUB_REPO     - Repository name
 *   GITHUB_BRANCH   - Branch to read from (default: "main")
 *   GITHUB_PATH     - Path in repo (default: "data/courses.json")
 */
export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  const path = process.env.GITHUB_PATH || 'data/courses.json';

  if (!token || !owner || !repo) {
    return res.status(500).json({ error: 'Server not configured: missing GitHub credentials' });
  }

  const apiBase = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    const fileRes = await fetch(`${apiBase}/contents/${path}?ref=${branch}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });

    if (!fileRes.ok) {
      const err = await fileRes.text();
      console.error('Failed to fetch courses:', err);
      return res.status(500).json({ error: 'Failed to read courses.json from GitHub' });
    }

    const fileData = await fileRes.json();
    const content = Buffer.from(fileData.content, 'base64').toString('utf-8');
    const courses = JSON.parse(content);

    return res.status(200).json({ courses });
  } catch (e) {
    console.error('Get courses error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
}