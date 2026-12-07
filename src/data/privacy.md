devlanes is an open source program that runs on your computer. It has no accounts and stores no user data on a server. The relays used for direct connections to boxes see [connection metadata](#remote-boxes). This policy covers the devlanes program, its browser extension, its GitHub Action and the devlanes.run website. It is effective from 2026-12-06.

## The devlanes program

devlanes sends no telemetry, usage data or crash reports. It connects to the services in your own lanes and to the machines you add as remote boxes. Connecting to a box can also make the requests under [Remote boxes](#remote-boxes). When a lane's infra image is missing, Docker pulls it from that image's registry.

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

## Remote boxes

Boxes reached over SSH or through a command make none of the requests below. The requests start when you pair a box for a direct connection, connect to one, or check whether your network allows it. They stop within a few minutes after the last of these ends. A box paired this way makes them for as long as a machine stays paired with it.

devlanes-run operates two relays: `relay1.devlanes.run` in Germany and `relay2.devlanes.run` in Finland. They run n0's `iroh-relay` without changes. A relay sees:

- the public key of each machine that connects
- the IP address and port it connects from
- when it connects and disconnects
- the sender, recipient and size of each packet it forwards

Lane traffic goes directly between the machines. For up to about 3 seconds after the direct path is lost, it can cross a relay, which cannot decrypt it.

A relay keeps on disk:

- its TLS certificate and Let's Encrypt account
- an error log, rotated at 3 files of 10 MB

An error line can name a machine's IP address, port and a short form of its key. A relay holds connected machines in memory only. Its metrics are counters.

A box publishes its public key and relay to n0's DNS service, `dns.iroh.link`. Machines connecting to the box look it up there. n0 receives the key, the relay and the IP address of each request.

devlanes asks your router over UPnP, NAT-PMP or PCP to forward a port. The request stays on your network.

A pairing code for a direct connection holds the box's public key, a one-time secret, its relay and up to 8 of its IP addresses. Anyone who sees one learns those addresses.

Set `remote.relays: []` in `~/.devlanes/config.yaml` to turn off the relays and n0's DNS. Boxes on your network stay reachable. To use your own relays instead, list them in `remote.relays`. Set `remote.port_mapping: false` to turn off the router request.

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

The star count of devlanes-run/devlanes is read when the site is built, so your browser makes no request to GitHub for it. The "Ask ChatGPT" and "Ask Claude" links on docs pages send the page's address to those services when you click them.

The fonts come from devlanes.run. The site sets no cookies. It keeps your theme and the tabs you pick in the docs in your browser's local storage.

## Changes

This policy's source is in [devlanes-run/website](https://github.com/devlanes-run/website). Each change is a commit there and updates the effective date.

## Contact

Open an issue on the repository your question is about. [devlanes-run/devlanes](https://github.com/devlanes-run/devlanes/issues) covers the program, [devlanes-run/browser](https://github.com/devlanes-run/browser/issues) the extension, [devlanes-run/action](https://github.com/devlanes-run/action/issues) the GitHub Action and [devlanes-run/website](https://github.com/devlanes-run/website/issues) the website.
