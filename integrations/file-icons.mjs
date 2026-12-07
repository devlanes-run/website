// Expressive Code plugin: titled code blocks are drawn as windows (see `windowStyles`), and one
// titled with a file name gets that file type's icon before the name, the way an editor tab
// shows it. The icons are the ones the examples index uses
// (the brands' own logos, and Material Design icons for the rest), inlined as data URIs, so a
// page loads nothing for them. Config blocks keep the devlanes file icon (config-docs.mjs), and
// terminal windows have a folder as their title, not a file.
import { createRequire } from 'node:module';
import { definePlugin } from '@astrojs/starlight/expressive-code';

const require = createRequire(import.meta.url);
const sets = {
  logos: require('@iconify-json/logos/icons.json'),
  mdi: require('@iconify-json/mdi/icons.json'),
  'simple-icons': require('@iconify-json/simple-icons/icons.json')
};

// Single-colour icons are drawn in this colour; the frame is dark in both themes.
const muted = '#a9a396';

/** kind: [icon, colour of a single-colour icon]. */
const icons = {
  js: ['logos:javascript'],
  ts: ['logos:typescript-icon'],
  react: ['logos:react'],
  json: ['mdi:code-json', '#e5c66b'],
  yaml: ['simple-icons:yaml', '#d98a8a'],
  toml: ['simple-icons:toml', '#b9a58a'],
  rust: ['simple-icons:rust', '#dea584'],
  python: ['logos:python'],
  go: ['logos:go'],
  java: ['logos:java'],
  kotlin: ['simple-icons:kotlin', '#a97bff'],
  gradle: ['simple-icons:gradle', '#6fb9c9'],
  xml: ['mdi:xml', '#e39a8f'],
  // Not `html`: Expressive Code rewrites that word in selectors.
  markup: ['logos:html-5'],
  css: ['logos:css-3'],
  sass: ['logos:sass'],
  shell: ['mdi:console', '#91c59f'],
  powershell: ['mdi:powershell', '#6ca8e8'],
  markdown: ['mdi:language-markdown-outline', muted],
  env: ['mdi:key-outline', '#e5c66b'],
  sql: ['mdi:database-outline', '#6ca8e8'],
  docker: ['logos:docker-icon'],
  caddy: ['simple-icons:caddy', '#56b98f'],
  make: ['mdi:file-cog-outline', muted],
  file: ['mdi:file-outline', muted]
};

const byName = [
  [/^(docker-)?compose(\.[\w-]+)?\.ya?ml$/, 'docker'],
  [/^Dockerfile(\.[\w-]+)?$/, 'docker'],
  [/^Caddyfile$/, 'caddy'],
  [/^(Makefile|justfile|Procfile|Taskfile\.ya?ml)$/, 'make'],
  [/^\.env(\.[\w-]+)?$/, 'env'],
  [/^Cargo\.(toml|lock)$/, 'rust'],
  [/^(build|settings)\.gradle(\.kts)?$/, 'gradle']
];

const byExtension = {
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  ts: 'ts',
  mts: 'ts',
  cts: 'ts',
  jsx: 'react',
  tsx: 'react',
  json: 'json',
  jsonc: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  rs: 'rust',
  py: 'python',
  go: 'go',
  java: 'java',
  kt: 'kotlin',
  kts: 'kotlin',
  xml: 'xml',
  html: 'markup',
  css: 'css',
  scss: 'sass',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  ps1: 'powershell',
  md: 'markdown',
  sql: 'sql',
  properties: 'make',
  conf: 'make'
};

/** The icon kind for a code block's title, or undefined when the title is not a file name. */
export function fileKind(title) {
  const name = title.trim().split(/[\\/]/).pop() ?? '';
  if (!name || /\s/.test(name)) return undefined;
  const named = byName.find(([pattern]) => pattern.test(name));
  if (named) return named[1];
  const extension = name.match(/\.([A-Za-z0-9]+)$/)?.[1]?.toLowerCase();
  if (!extension) return undefined;
  return byExtension[extension] ?? 'file';
}

function dataUri([name, colour = muted]) {
  const [prefix, id] = name.split(':');
  const set = sets[prefix];
  const icon = set?.icons[id];
  if (!icon) throw new Error(`file-icons: ${name} is not in @iconify-json/${prefix}`);
  const width = icon.width ?? set.width ?? 24;
  const height = icon.height ?? set.height ?? 24;
  const body = icon.body.replaceAll('currentColor', colour);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  // Base64, whose alphabet no CSS parser or minifier along the way can misread.
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}")`;
}

// Every titled block is the same window as the landing page's terminals: three dots with the
// first in paint, and a dashed line under the bar. A terminal's title is centred. A file's name
// is a tab after the dots with a line under it, grey for any file (the tab indicator's colour in
// astro.config.mjs) and paint for the devlanes files (config-docs.mjs), the ones whose keys
// explain themselves on hover.
const dots = 'linear-gradient(to right, #f5c542 34%, #4a463f 34%)';
const dashes =
  'repeating-linear-gradient(to right, rgba(255, 255, 255, 0.18) 0 4px, transparent 4px 7px)';
const windowStyles = `
.frame.is-terminal .header {
  &::before {
    background: ${dots};
  }

  &::after {
    border-bottom: 0;
    background: ${dashes} bottom / 100% 1px no-repeat;
  }
}

.frame.has-title:not(.is-terminal) .header {
  padding-inline-start: calc(var(--ec-uiPadInl) + 2.1rem);
  background:
    ${dashes} bottom / 100% 1px no-repeat,
    var(--ec-frm-edTabBarBg);

  &::after {
    content: '';
    position: absolute;
    top: 50%;
    left: var(--ec-uiPadInl);
    width: 2.1rem;
    height: 0.56rem;
    translate: 0 -50%;
    background: ${dots};
    -webkit-mask: var(--ec-frm-trmIcon) no-repeat;
    mask: var(--ec-frm-trmIcon) no-repeat;
    pointer-events: none;
  }
}
`;

const styles = `
${windowStyles}
.frame.has-title[data-file-icon] .header .title {
  display: flex;
  align-items: center;
  gap: 0.55em;

  &::before {
    content: '';
    flex: none;
    width: 1.35em;
    height: 1.35em;
    background: var(--dl-file-icon) center / contain no-repeat;
  }
}
${Object.entries(icons)
  .map(([kind, icon]) => `.frame[data-file-icon='${kind}'] { --dl-file-icon: ${dataUri(icon)}; }`)
  .join('\n')}
`;

export function pluginFileIcons() {
  return definePlugin({
    name: 'devlanes file icons',
    baseStyles: styles,
    hooks: {
      postprocessRenderedBlock({ codeBlock, renderData }) {
        const title = codeBlock.props.title;
        if (typeof title !== 'string' || codeBlock.props.frame === 'terminal') return;
        // These carry the devlanes file icon already.
        const { metaOptions } = codeBlock;
        if (metaOptions.getBoolean('devlanes') || metaOptions.getBoolean('devlanes-user')) return;
        const kind = fileKind(title);
        if (kind) renderData.blockAst.properties['data-file-icon'] = kind;
      }
    }
  });
}
