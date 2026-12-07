import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

// What `npx skills add https://devlanes.run` reads: the index, then the archive it names, which
// it refuses when the digest does not match. The build must also keep the dot folder.
test('the agent skill is discoverable, matches its digest and its links resolve', async ({
  request
}) => {
  const index = await (await request.get('/.well-known/agent-skills/index.json')).json();
  expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  const [skill] = index.skills;
  const archive = await request.get(skill.url);
  expect(archive.ok(), skill.url).toBe(true);
  const digest = createHash('sha256')
    .update(await archive.body())
    .digest('hex');
  expect(skill.digest).toBe(`sha256:${digest}`);

  const markdown = await (await request.get('/SKILL.md')).text();
  expect(markdown).toMatch(/^---\nname: devlanes\n/);
  expect(markdown).toMatch(/\nmetadata:\n( {2}.*\n)* {2}version: "[^"]+"\n/);
  const links = [...markdown.matchAll(/\]\((references\/[\w.-]+\.md)\)/g)].map(([, path]) => path);
  expect(links.length).toBeGreaterThan(0);
  for (const path of new Set(links)) expect((await request.get(`/${path}`)).ok(), path).toBe(true);

  const llms = await (await request.get('/llms.txt')).text();
  const start = llms.split('\n## ')[1] ?? '';
  expect(start).toContain('(https://devlanes.run/SKILL.md)');
});
