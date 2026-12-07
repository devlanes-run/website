import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import {
  digestOf,
  discoverySchema,
  publishSkill,
  skillArchive,
  skillVersion,
  stampSkill
} from './sync-skill.mjs';

const run = promisify(execFile);
const skillMd = '---\nname: devlanes\ndescription: Runs dev services.\n---\n\n# devlanes\n';
const stamped =
  '---\nname: devlanes\ndescription: Runs dev services.\nmetadata:\n  version: "0.17.1"\n  author: "devlanes-run"\n---\n\n# devlanes\n';
const release = { version: '0.17.1' };

/** Writes `files` into a fresh skill directory and returns it with a public directory. */
async function fixture(files) {
  const root = await mkdtemp(join(tmpdir(), 'website-skill-'));
  const skill = join(root, 'skill');
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(skill, path, '..'), { recursive: true });
    await writeFile(join(skill, path), content);
  }
  return { root, skill, publicDir: join(root, 'public') };
}

test('publishes the skill, an archive tar unpacks and an index with its digest', async () => {
  const { root, skill, publicDir } = await fixture({
    'SKILL.md': skillMd,
    'references/setup.md': '# Setup\n',
    'references/remote.md': '[back](../SKILL.md)\n'
  });
  try {
    await publishSkill(skill, publicDir, release);
    const wellKnown = join(publicDir, '.well-known', 'agent-skills');
    const index = JSON.parse(await readFile(join(wellKnown, 'index.json'), 'utf8'));
    const archive = await readFile(join(wellKnown, 'devlanes.tgz'));
    assert.deepEqual(index, {
      $schema: discoverySchema,
      skills: [
        {
          name: 'devlanes',
          type: 'archive',
          description: 'Runs dev services.',
          url: '/.well-known/agent-skills/devlanes.tgz',
          digest: digestOf(archive)
        }
      ]
    });
    assert.equal(await readFile(join(publicDir, 'SKILL.md'), 'utf8'), stamped);
    assert.equal(await readFile(join(publicDir, 'references', 'setup.md'), 'utf8'), '# Setup\n');

    // The files sit at the archive's root, not in a folder.
    const out = join(root, 'out');
    await mkdir(out);
    // A relative path: GNU tar reads `C:` in an absolute Windows path as a remote host.
    const file = relative(out, join(wellKnown, 'devlanes.tgz')).split(sep).join('/');
    await run('tar', ['-xzf', file], { cwd: out });
    assert.equal(await readFile(join(out, 'SKILL.md'), 'utf8'), stamped);
    assert.deepEqual((await readdir(join(out, 'references'))).sort(), ['remote.md', 'setup.md']);

    // A reference removed upstream leaves the site with the next sync.
    await rm(join(skill, 'references', 'remote.md'));
    await publishSkill(skill, publicDir, release);
    assert.deepEqual(await readdir(join(publicDir, 'references')), ['setup.md']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('stamps the release and author over upstream values and keeps other metadata', () => {
  const upstream = [
    '---',
    'name: devlanes',
    'description: Runs dev services.',
    '# Hidden from skill lists.',
    'metadata:',
    '  internal: true',
    '  version: 1',
    '---',
    '',
    '# devlanes',
    ''
  ].join('\r\n');
  const out = stampSkill(upstream, { version: '0.17.1', author: 'devlanes-run' });
  assert.equal(
    out,
    '---\nname: devlanes\ndescription: Runs dev services.\n# Hidden from skill lists.\nmetadata:\n  internal: true\n  version: "0.17.1"\n  author: "devlanes-run"\n---\n\n# devlanes\n'
  );
});

test('versions a stable release by its tag and anything else by its commit', () => {
  const commit = '5817793e353e9a1b2c3d';
  for (const [ref, version] of [
    ['v0.17.1', '0.17.1'],
    ['0.17.1', '0.17.1'],
    ['v1.0.0-rc.1', '5817793e353e'],
    ['main', '5817793e353e'],
    ['local', '5817793e353e']
  ]) {
    assert.equal(skillVersion(ref, commit), version, ref);
  }
});

test('builds the same archive bytes on every machine and in any file order', () => {
  const a = Buffer.from(skillMd);
  const b = Buffer.from('x'.repeat(700));
  const one = skillArchive(
    new Map([
      ['SKILL.md', a],
      ['references/b.md', b]
    ])
  );
  const other = skillArchive(
    new Map([
      ['references/b.md', b],
      ['SKILL.md', a]
    ])
  );
  assert.deepEqual(one, other);
  // Pinned so a build on another OS or Node version that changes the bytes shows up here
  // instead of as a digest that differs between builds of the same skill.
  assert.equal(
    digestOf(one),
    'sha256:416d9e61b9b629dd38ce2b08ff17a601c58ef4843c93d9b52a6957fa76483e53'
  );
});

test('refuses a skill the discovery index cannot describe or the site cannot serve', async () => {
  const cases = [
    [{ 'SKILL.md': '# no frontmatter\n' }, /no frontmatter/],
    [{ 'SKILL.md': '---\nname: devlanes\nmetadata: v1\n---\n' }, /metadata.*not a map/],
    [{ 'SKILL.md': '---\nname: Dev_Lanes\ndescription: x\n---\n' }, /no valid name/],
    [{ 'SKILL.md': '---\nname: devlanes\n---\n' }, /description/],
    [{ 'SKILL.md': skillMd, 'assets/logo.svg': '<svg/>' }, /Unexpected file.*assets\/logo.svg/],
    [{ 'references/setup.md': '# Setup\n' }, /no SKILL.md/]
  ];
  for (const [files, error] of cases) {
    const { root, skill, publicDir } = await fixture(files);
    try {
      await assert.rejects(publishSkill(skill, publicDir, release), error);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});
