devlanes is an open source program that runs on your computer. It has no accounts and stores no user data on a server. When you connect machines by ticket, the relays of devlanes-run see which machines connect and from which IP addresses, hold that in memory while a machine stays connected, and write it to disk only when an error line names a machine, in a log that is rotated, as [Connecting to boxes by ticket](#connecting-to-boxes-by-ticket) describes. This policy covers the devlanes program, its browser extension, its GitHub Action and the devlanes.run website. It is effective from TODO-MERGE-DATE.

## The devlanes program

devlanes sends no telemetry, usage data or crash reports. It connects to the services in your own lanes and to the machines you add as remote boxes. When you connect to a box by ticket, it also contacts relay servers, n0's DNS service and your router, as [Connecting to boxes by ticket](#connecting-to-boxes-by-ticket) describes. When a lane's infra image is missing, Docker pulls it from that image's registry.

Its other requests are release checks. The daemon checks 30 seconds after it starts, then every 4 hours and when the TUI opens if the last check is more than an hour old. It asks the source you installed devlanes from for the latest version.

- GitHub releases of devlanes-run/devlanes, for `install.sh`, `install.ps1` and cargo installs.
- `registry.npmjs.org`, for npm, pnpm, Bun and Yarn installs.
- `pypi.org`, for uv, pipx and pip installs.
- The Homebrew tap's formula on `raw.githubusercontent.com`, for Homebrew installs.

When a new version is out, devlanes also reads its release notes from `raw.githubusercontent.com`. Each check is a plain HTTPS request made with curl. It sends nothing about you or your projects, though the server sees your IP address as it does for any request. The answer is cached in the devlanes folder on your computer.

With `updates.mode: auto`, the default, devlanes installs patch releases in the background. A script install downloads the release from GitHub. A package manager install runs that package manager, which contacts its own registry.

Set `updates.mode: disable` in `~/.devlanes/config.yaml`, or set `DEVLANES_NO_UPDATE_CHECK=1`, to turn the checks off. They are also off in CI.

The install scripts at `devlanes.run/install.sh` and `devlanes.run/install.ps1` download the release files from GitHub.

When Claude shows the lane card that `devlanes mcp` returns, the card may load Claude's fonts from `assets.claude.ai`.

## Connecting to boxes by ticket

A machine can pair with a box by a one-time ticket and then connect to it directly, peer to peer, without SSH. devlanes makes none of the requests in this section until you ask for a ticket with `devlanes daemon pair` or `p` in the TUI's Boxes view, connect with a ticket, or run `devlanes doctor --p2p`. They run while this machine has a ticket open, has a machine paired with it by ticket, or is connected to or trying to reach a box paired by ticket, and for a few minutes after `devlanes doctor --p2p`. They stop within a few minutes after the last of those ends. On a box, that means for as long as any machine stays paired with it by ticket.

devlanes-run operates two relay servers, `relay1.devlanes.run` in Germany and `relay2.devlanes.run` in Finland. They run n0's open source `iroh-relay`, unmodified. While the requests run, devlanes keeps one connection to a relay and sends a probe to each relay to learn this machine's public IP address and port. A relay sees the public key of each machine that connects, the IP address and port it connects from, when it connects and disconnects, and the sender, recipient and size of each packet it forwards. Until two machines have a direct path, the relay forwards their handshake, which is encrypted end to end. The traffic of your lanes then goes directly between the two machines. When the direct path is lost, devlanes closes the connection within about 3 seconds, and what the session sends in that time can cross a relay, encrypted end to end with keys the relay never has.

A relay keeps nothing on disk except its TLS certificate and the Let's Encrypt account it gets the certificate with. It holds the machines connected to it in memory only. Its metrics are counters, such as connections accepted, bytes forwarded and distinct keys per day. It logs errors only, and an error line can name a machine's IP address, port and a short form of its key. The log is rotated at 3 files of 10 MB, so older lines are deleted. The relays' configuration is in [devlanes-run/relay](https://github.com/devlanes-run/relay).

A box that listens for machines, because a ticket is open or a machine is paired with it by ticket, publishes a signed record of its public key and its relay to `dns.iroh.link`. That DNS service is run by n0, the makers of the iroh library devlanes connects with. A machine that connects to a box paired by ticket looks up the box's record there when it dials. n0 receives the key, the relay's address and the IP address each publish and each lookup comes from.

With `remote.port_mapping` on, the default, devlanes asks your router over UPnP, NAT-PMP or PCP to forward a port to this machine. That request stays on your local network.

A ticket holds the box's public key, a one-time secret, the box's relay and up to 8 of its IP addresses, local and public. Anyone who sees a ticket learns those addresses, also after it was used or expired.

Set `remote.relays: []` in `~/.devlanes/config.yaml` to turn off the relays and n0's DNS. Machines on one network still reach each other at the addresses in a ticket. To use relays of your own, list them in `remote.relays`, and devlanes contacts those relays and not the ones of devlanes-run. Set `remote.port_mapping: false` to turn off the router request.

devlanes still sends no telemetry. The relays and n0 receive nothing readable about your projects, lanes, environments or files.

## The browser extension

The extension runs in Chrome, Brave, Edge and other Chromium browsers. It talks only to the devlanes program on your computer, through the browser's native messaging. It makes no network requests of its own. It has no analytics or telemetry, and it sends no data to devlanes-run or to anyone else.

It reads the URLs of `https://*.localhost` tabs to know which lane a tab shows. It doesn't read other tabs. The login fill reads form fields marked with the autocomplete tokens `username`, `email`, `current-password` and `new-password`, on `https://*.localhost` pages only.

From devlanes it receives projects, lanes, URLs, branch names, lane states and box names. It never receives environments, secrets or logs.

When "Remember passwords" is on and you sign in on a lane, the extension saves that username and password in `chrome.storage.local` in that browser. They are stored unencrypted, so use the fill for test accounts only. Nothing is synced. Settings also live in `chrome.storage.local`. The last list of projects and lanes, and recent lane-switch notices, live in `chrome.storage.session`, which the browser clears when it closes.

In the popup's settings you can turn off the fill and saved passwords, and delete a project's saved logins. Removing the extension deletes all of its stored data.

The extension's data is not sold or transferred. It is not used for anything outside the extension's purpose, and it is not used to decide credit or lending.

## The GitHub Action

devlanes-run/action downloads devlanes from GitHub releases. By default, when a step of the job or a unit of the lane fails, it uploads the lane's logs as an artifact of that run in your repository. To tell whether a step failed, it reads the jobs of the run from the GitHub API with the job's token. `upload-logs` can make the upload always or never, and `cleanup: keep` uploads no logs.

## The devlanes.run website

Cloudflare serves the site. Every request reaches Cloudflare with your IP address, your browser's user agent and the page you ask for. Cloudflare handles it under the [Cloudflare privacy policy](https://www.cloudflare.com/privacypolicy/).

Each page loads a Plausible Analytics script from `metrics.arthur.one`. It reports page views, time on the page, scroll depth, outbound link clicks, file downloads and form submissions. Each report sends the event, the page address and the referrer to `metrics.arthur.one`. Outbound link and download reports also send the link's address. The request also carries your IP address and user agent. Blocking that address stops the analytics, and the site still works.

The home page asks `api.github.com` for the star count of devlanes-run/devlanes, so GitHub receives that request. The "Ask ChatGPT" and "Ask Claude" links on docs pages send the page's address to those services when you click them.

The fonts come from devlanes.run. The site sets no cookies. It keeps your theme and the tabs you pick in the docs in your browser's local storage.

## Changes

This policy's source is in [devlanes-run/website](https://github.com/devlanes-run/website). Each change is a commit there and updates the effective date.

## Contact

Open an issue on the repository your question is about. [devlanes-run/devlanes](https://github.com/devlanes-run/devlanes/issues) covers the program, [devlanes-run/browser](https://github.com/devlanes-run/browser/issues) the extension, [devlanes-run/action](https://github.com/devlanes-run/action/issues) the GitHub Action and [devlanes-run/website](https://github.com/devlanes-run/website/issues) the website.
