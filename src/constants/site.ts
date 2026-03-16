/**
 * Where the project is hosted on GitHub. Used for "Star" and "Issues" links.
 * Update this if you use a different org or repo name.
 */
export const GITHUB_REPO_URL = 'https://github.com/lengebre/ohtodev';

/** Owner/repo for GitHub API (e.g. stargazers count). */
export const GITHUB_REPO_PATH = 'lengebre/ohtodev';

export const GITHUB_API_REPO_URL = `https://api.github.com/repos/${GITHUB_REPO_PATH}`;

export const GITHUB_LINKS = {
  repo: GITHUB_REPO_URL,
  stars: GITHUB_REPO_URL,
  issues: `${GITHUB_REPO_URL}/issues`,
} as const;
