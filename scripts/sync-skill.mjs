// Publishes the devlanes agent skill: SKILL.md at /SKILL.md with its references at /references/,
// so the relative links inside it work on the site, and an Agent Skills discovery index
// (https://github.com/cloudflare/agent-skills-discovery-rfc, v0.2.0) at
// /.well-known/agent-skills/index.json pointing at a gzipped tar of the whole skill, which
// `npx skills add https://devlanes.run` installs. scripts/sync.mjs runs this.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { isMap, parseDocument, parse as parseYaml, Scalar } from 'yaml';

export const discoverySchema = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';
export const wellKnownDir = '.well-known/agent-skills';

/** Every regular file of the skill directory, keyed by its POSIX path inside it. */
export async function readSkill(directory) {
  const files = new Map();
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/');
    files.set(path, await readFile(join(entry.parentPath, entry.name)));
  }
  return files;
}

const frontmatterPattern = /^---\n([\s\S]*?)\n---\n/;

/**
 * The version a published skill carries: a stable release tag without its `v`, otherwise the
 * commit, so a preview of a branch never claims a release's version.
 */
export function skillVersion(ref, commit) {
  const release = ref.match(/^v?(\d+\.\d+\.\d+)$/)?.[1];
  return release ?? commit.slice(0, 12);
}

/**
 * SKILL.md with `metadata.version` and `metadata.author` set, as quoted strings, so installs
 * can tell which release they hold. Other metadata and the rest of the file are kept.
 */
export function stampSkill(markdown, { version, author }) {
  const text = markdown.replace(/\r\n/g, '\n');
  const match = text.match(frontmatterPattern);
  if (!match) throw new Error('SKILL.md has no frontmatter');
  const document = parseDocument(match[1]);
  if (document.errors.length)
    throw new Error(`SKILL.md frontmatter: ${document.errors[0].message}`);
  const metadata = document.get('metadata');
  if (metadata !== undefined && !isMap(metadata)) {
    throw new Error('SKILL.md has a metadata field that is not a map');
  }
  for (const [key, value] of [
    ['version', version],
    ['author', author]
  ]) {
    const scalar = new Scalar(value);
    scalar.type = Scalar.QUOTE_DOUBLE;
    document.setIn(['metadata', key], scalar);
  }
  // No folding: the description stays on one line, as written.
  const frontmatter = document.toString({ lineWidth: 0 });
  return `---\n${frontmatter}---\n${text.slice(match[0].length)}`;
}

/** Name and description from the frontmatter of SKILL.md, checked against the spec's rules. */
export function skillMetadata(files) {
  const skill = files.get('SKILL.md');
  if (!skill) throw new Error('The skill has no SKILL.md');
  const frontmatter = skill.toString('utf8').replace(/\r\n/g, '\n').match(frontmatterPattern)?.[1];
  const { name, description } = frontmatter ? (parseYaml(frontmatter) ?? {}) : {};
  if (typeof name !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) {
    throw new Error(`SKILL.md has no valid name: ${name}`);
  }
  if (typeof description !== 'string' || !description || description.length > 1024) {
    throw new Error('SKILL.md needs a description of at most 1024 characters');
  }
  return { name, description };
}

/** One ustar header block. Owner, mode and time are fixed so the bytes depend on content only. */
function tarHeader(path, size) {
  const header = Buffer.alloc(512);
  if (Buffer.byteLength(path) > 100) throw new Error(`Path too long for the archive: ${path}`);
  header.write(path, 0);
  header.write('0000644\0', 100);
  header.write('0000000\0', 108);
  header.write('0000000\0', 116);
  header.write(`${size.toString(8).padStart(11, '0')}\0`, 124);
  header.write('00000000000\0', 136);
  header.write('        ', 148);
  header.write('0', 156);
  header.write('ustar\u000000', 257);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return header;
}

/**
 * The skill as a gzipped tar with its files at the root, as the discovery spec requires. The index
 * carries the archive's SHA-256, so the same files must give the same bytes on every build:
 * entries are sorted and carry no timestamps or owners, and the gzip header has no time and an
 * unknown OS (zlib writes the build machine's).
 */
export function skillArchive(files) {
  const blocks = [];
  for (const path of [...files.keys()].sort()) {
    const content = files.get(path);
    blocks.push(tarHeader(path, content.length), content);
    blocks.push(Buffer.alloc((512 - (content.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  const archive = gzipSync(Buffer.concat(blocks), { level: 9 });
  archive[9] = 0xff;
  return archive;
}

export const digestOf = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

/**
 * Writes the skill into the public directory: /SKILL.md, /references/, the archive and the
 * discovery index. Anything else at the skill's root would land among the site's own files
 * (/assets/ is the site's), so it is refused until the site has somewhere to put it.
 */
export async function publishSkill(directory, publicDir, { version, author = 'devlanes-run' }) {
  const files = await readSkill(directory);
  // Stamped before anything else reads it: /SKILL.md and the archive carry the same bytes.
  const skillMd = files.get('SKILL.md');
  if (skillMd) {
    files.set('SKILL.md', Buffer.from(stampSkill(skillMd.toString('utf8'), { version, author })));
  }
  const { name, description } = skillMetadata(files);
  for (const path of files.keys()) {
    if (path !== 'SKILL.md' && !/^references\/[\w-][\w.-]*$/.test(path)) {
      throw new Error(`Unexpected file in the skill: ${path}`);
    }
  }
  const archive = skillArchive(files);
  // `.tgz`, not `.tar.gz`: Vite's preview and dev servers send any `.gz` file with
  // `Content-Encoding: gzip`, so clients would unpack the transfer and miss the digest.
  const archiveName = `${name}.tgz`;
  const index = {
    $schema: discoverySchema,
    skills: [
      {
        name,
        type: 'archive',
        description,
        url: `/${wellKnownDir}/${archiveName}`,
        digest: digestOf(archive)
      }
    ]
  };
  const references = join(publicDir, 'references');
  const wellKnown = join(publicDir, ...wellKnownDir.split('/'));
  // Cleared first, so a reference or skill removed upstream does not stay published.
  await rm(references, { recursive: true, force: true });
  await rm(wellKnown, { recursive: true, force: true });
  await mkdir(references, { recursive: true });
  await mkdir(wellKnown, { recursive: true });
  for (const [path, content] of files)
    await writeFile(join(publicDir, ...path.split('/')), content);
  await writeFile(join(wellKnown, archiveName), archive);
  await writeFile(join(wellKnown, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  return { name, files: files.size };
}
