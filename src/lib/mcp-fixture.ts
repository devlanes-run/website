// What the fake host on /agents/ tells the MCP Apps card (src/scripts/mcp-card.ts): the result
// of a `start` tool call and the answers to the card's own tool calls. The shapes are the
// `lane-ready` preview of crates/mcp-ui/tests/it/fixtures.rs in devlanes, with the site's demo
// names. When the card of a new release reads a field this file lacks, copy it from there.

/** The clock the times below are written against; the host moves them to the real one. */
export const now = 1_794_000_000_000;

const lane = 'myapp@1';
const branch = 'feat/checkout';
const agent = { kind: 'agent', agent_id: 'cursor', session_id: 'cursor-session' };

function service(name: string, port: number, readyCheck: string, host?: string) {
  const url = host ? `https://${host}` : undefined;
  return {
    name,
    lane,
    state: 'ready',
    pid: 60_000 + port - 20_000,
    exit_code: null,
    ports: { http: port },
    urls: [`http://127.0.0.1:${port}`, ...(url ? [url] : [])],
    actor: agent,
    reason: null,
    kind: 'service',
    autostart: true,
    hidden: false,
    tags: [],
    started_at_ms: now - 600_000,
    cpu_percent: 4,
    memory_bytes: 188_743_680,
    ready_check: readyCheck,
    role: 'service',
    ...(url ? { public_url: url } : {})
  };
}

function task(name: string) {
  return {
    name,
    lane,
    state: 'exited',
    pid: null,
    exit_code: 0,
    ports: {},
    urls: [],
    actor: { kind: 'human' },
    reason: null,
    kind: 'task',
    autostart: false,
    hidden: false,
    tags: [],
    started_at_ms: null,
    cpu_percent: null,
    memory_bytes: null,
    pty: false,
    role: 'setup'
  };
}

const units = [
  service('api', 20_012, 'http', 'api.myapp1.localhost'),
  service('web', 20_013, 'http', 'myapp1.localhost'),
  service('worker', 20_014, 'started'),
  task('database'),
  task('migrate')
];

/** The text every host gets, and the page shows until the card has drawn itself. */
export const text = [
  `${lane} (${branch}): 3/3 ready`,
  `ready ${lane}:api    https://api.myapp1.localhost`,
  `ready ${lane}:web    https://myapp1.localhost`,
  `ready ${lane}:worker`
].join('\n');

export const input = { args: ['start'], cwd: '/home/you/dev/myapp' };

export const result = {
  content: [{ type: 'text', text }],
  structuredContent: {
    command: 'start',
    args: ['start', '--timeout', '170s'],
    cwd: input.cwd,
    exit_code: 0,
    view: 'lane',
    data: {
      lane,
      branch,
      started: units.map(({ name }) => `${lane}:${name}`),
      already_running: [],
      whole_lane: true,
      ready: true,
      timed_out: false,
      failures: [],
      skipped_tasks: [],
      units,
      warnings: [],
      start_id: 7
    },
    read_only: false,
    card: 1
  },
  isError: false
};

/** The card's app-only tools, by name. */
export const tools: Record<string, unknown> = {
  app_snapshot: {
    content: [{ type: 'text', text: '1 lanes' }],
    structuredContent: {
      status: {
        items: [
          {
            reference: lane,
            project: 'myapp',
            index: 1,
            branch,
            path: '/home/you/dev/myapp-feat-checkout',
            state: 'running',
            config_changed: false,
            units,
            profile: null,
            profiles: [],
            moves_to: null,
            domain: 'myapp1.localhost',
            port_block: [20_010, 20_019],
            reason: null,
            needs_env: false,
            containers: ['postgres', 'redis'].map((name) => ({
              name,
              ports: {},
              hidden: false,
              state: 'healthy'
            }))
          }
        ],
        truncated: false,
        next_cursor: null
      },
      top: null,
      hosts: null,
      newest_card: { [lane]: 1 },
      read_only: false
    }
  },
  // The buttons work, and change nothing: there is no lane behind this page.
  app_action: {
    content: [{ type: 'text', text: 'done' }],
    structuredContent: { exit_code: 0, text: 'done', data: null, read_only: false }
  }
};
