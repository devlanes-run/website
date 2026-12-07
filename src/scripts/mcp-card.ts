// The MCP Apps card on /agents/ is the real one: the document `devlanes mcp` serves to chat
// hosts, synced from the release into /mcp-card/. This is the host around it, the part Claude
// Desktop or Cursor play: it puts the card in a sandboxed frame, answers its `ui/initialize`,
// sends the result of a `start` call and answers the card's own tool calls from
// src/lib/mcp-fixture.ts. It follows crates/mcp-ui/tests/it/preview/host.js in devlanes, without
// that page's host switches. The tool's text stays on the page until the card has drawn itself.
import { input, now, result, tools } from '../lib/mcp-fixture';

interface Message {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: { name?: string; height?: number };
}

const shift = Date.now() - now;

/** Moves every absolute time by `shift`, so "10m ago" stays 10 minutes. */
function rebase(value: unknown, key?: string): unknown {
  if (Array.isArray(value)) return value.map((item) => rebase(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rebase(v, k)]));
  }
  if (typeof value === 'number' && key?.endsWith('_ms') && value > 1e12) return value + shift;
  return value;
}

function host(box: HTMLElement, frame: HTMLIFrameElement, card: string): void {
  const send = (message: object): void => {
    frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...message }, '*');
  };

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow) return;
    const message = event.data as Message | null;
    if (message?.jsonrpc !== '2.0') return;
    const { id, method, params } = message;
    switch (method) {
      case 'ui/initialize':
        send({
          id,
          result: {
            protocolVersion: '2026-01-26',
            hostInfo: { name: 'devlanes.run', version: '1' },
            hostCapabilities: { openLinks: {}, serverTools: {}, logging: {} },
            // No style variables: the card then draws itself in the devlanes palette.
            hostContext: {
              theme: 'dark',
              displayMode: 'inline',
              availableDisplayModes: ['inline'],
              containerDimensions: { maxHeight: 4000 },
              safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
              platform: 'desktop',
              locale: 'en-US'
            }
          }
        });
        break;
      case 'ui/notifications/initialized':
        send({ method: 'ui/notifications/tool-input', params: { arguments: input } });
        send({ method: 'ui/notifications/tool-result', params: rebase(result) });
        break;
      case 'tools/call': {
        const answer = tools[params?.name ?? ''];
        const missing = { content: [{ type: 'text', text: 'not in this demo' }], isError: true };
        send({ id, result: answer ? rebase(answer) : missing });
        break;
      }
      case 'ui/notifications/size-changed':
        if (!params?.height) break;
        frame.style.height = `${params.height}px`;
        box.dataset.mcpCard = 'ready';
        break;
      default:
        // Links, messages to the agent and model context: accepted, and nothing happens.
        if (id !== undefined && method) send({ id, result: {} });
    }
  });

  frame.srcdoc = card;
}

for (const box of document.querySelectorAll<HTMLElement>('[data-mcp-card]')) {
  const frame = box.querySelector('iframe');
  const source = box.dataset.mcpCard;
  if (!frame || !source) continue;
  // The card is about 75 kB, so it loads when the picture comes near the screen.
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      fetch(source)
        .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
        .then((card) => host(box, frame, card))
        // A build without the card keeps the text.
        .catch(() => {});
    },
    { rootMargin: '600px' }
  );
  observer.observe(box);
}
