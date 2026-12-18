/**
 * Vercel/Netlify Serverless Function: Save courses to GitHub repository
 *
 * Expected env vars (set in Vercel/Netlify dashboard):
 *   GITHUB_TOKEN    - GitHub Personal Access Token (repo scope)
 *   GITHUB_OWNER    - GitHub username or org (e.g., "AdarshShinde0608")
 *   GITHUB_REPO     - Repository name (e.g., "Custom_Course_Hub")
 *   GITHUB_BRANCH   - Branch to write to (default: "main")
 *   GITHUB_PATH     - Path in repo (default: "data/courses.json")
 */
export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { courses, commitMessage } = req.body;

  if (!Array.isArray(courses)) {
    return res.status(400).json({ error: 'Invalid payload: courses must be an array' });
  }

  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';
  const path = process.env.GITHUB_PATH || 'data/courses.json';

  if (!token || !owner || !repo) {
    console.error('Missing required env vars:', { token: !!token, owner, repo });
    return res.status(500).json({ error: 'Server not configured: missing GitHub credentials' });
  }

  const apiBase = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    // 1. Get current file SHA (required for update)
    const fileRes = await fetch(`${apiBase}/contents/${path}?ref=${branch}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
      },
    });

    let sha = null;
    if (fileRes.ok) {
      const fileData = await fileRes.json();
      sha = fileData.sha;
    } else if (fileRes.status !== 404) {
      const err = await fileRes.text();
      console.error('Failed to fetch current file:', err);
      return res.status(500).json({ error: 'Failed to read existing courses.json' });
    }

    // 2. Prepare new content
    const content = JSON.stringify(courses, null, 2);
    const encodedContent = Buffer.from(content).toString('base64');

    // 3. Create/update file via GitHub API
    const updateRes = await fetch(`${apiBase}/contents/${path}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage || `Update courses.json - ${new Date().toISOString()}`,
        content: encodedContent,
        branch,
        sha, // null for new file, string for update
      }),
    });

    if (!updateRes.ok) {
      const err = await updateRes.text();
      console.error('GitHub API error:', err);
      return res.status(500).json({ error: 'Failed to save to GitHub' });
    }

    const result = await updateRes.json();
    return res.status(200).json({
      success: true,
      commit: {
        sha: result.commit.sha,
        html_url: result.commit.html_url,
        message: result.commit.message,
      },
    });
  } catch (e) {
    console.error('Save courses error:', e);
    return res.status(500).json({ error: 'Internal server error' });
  }
}