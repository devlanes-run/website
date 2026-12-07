// Shared by astro.config.mjs, the site layout and the files written for language models.
export const siteDescription =
  'devlanes runs your dev stack per Git worktree, with separate ports and HTTPS hostnames. Run a branch locally or on a remote machine and open it on localhost.';
export const tagline = 'Run your stack anywhere. Open it on localhost.';

// Pages outside the docs that have a Markdown twin. integrations/markdown.mjs converts each
// one's built HTML into it, and llms.txt lists them under Optional. A page with `endpoint` writes
// its own twin instead: the examples index is a list of data, which reads better written from the
// data, and the privacy policy is served from its Markdown source so it arrives whole. The home
// page has none: it is pictures of the product, and what it says is in llms.txt and the docs.
/** @type {{ path: string, twin: string, title: string, endpoint?: boolean }[]} */
export const sitePages = [
  { path: '/why/', twin: '/why.md', title: 'Why devlanes' },
  { path: '/lanes/', twin: '/lanes.md', title: 'Lanes' },
  { path: '/remote/', twin: '/remote.md', title: 'Remote boxes' },
  { path: '/agents/', twin: '/agents.md', title: 'Coding agents' },
  { path: '/examples/', twin: '/examples.md', title: 'Examples', endpoint: true },
  { path: '/privacy/', twin: '/privacy.md', title: 'Privacy policy', endpoint: true }
];
