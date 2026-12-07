// The star count the header and the home page show. It is read once per build and written into
// the pages, so no visitor's browser asks GitHub for it. A build that cannot reach GitHub shows
// no count rather than failing.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../src/data/repo.json', import.meta.url));

/** The repository's star count, or null when GitHub does not answer with one. */
export async function starCount(repository, fetcher = fetch, token = undefined) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await fetcher(`https://api.github.com/repos/${repository}`, {
      headers,
      signal: AbortSignal.timeout(30_000)
    });
    if (!response.ok) return null;
    const { stargazers_count: stars } = await response.json();
    return Number.isInteger(stars) ? stars : null;
  } catch {
    return null;
  }
}

export async function syncRepo(repository, env = process.env) {
  const stars = await starCount(repository, fetch, env.GH_TOKEN);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ repository, stars })}\n`);
  console.log(
    stars === null
      ? `No star count for ${repository}: GitHub did not answer with one.`
      : `Synced ${repository}: ${stars} stars.`
  );
}
