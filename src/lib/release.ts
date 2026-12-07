// What the devlanes release the site was synced from can do, read from its synced docs, so the
// product pages describe that release and link only to pages it has. A preview synced with
// DEVLANES_REF=main shows what the next release adds.

// Pairing and connecting peer to peer arrived with the page that moved SSH to a how-to of its
// own. Globbed rather than read from disk for the same reason as nav.ts.
const peerToPeerDoc = import.meta.glob<string>(
  '../content/docs/docs/how-to/remote/connect-over-ssh.md',
  { query: '?raw', import: 'default', eager: true }
);

export const release = {
  peerToPeer: Object.keys(peerToPeerDoc).length > 0
};
