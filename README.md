# N-Ops Admin UI

Web admin console for [N-Ops](https://nops.app), the open-source infrastructure control plane by Neko Nik, in partnership with YSPL.

**Documentation: [docs.nops.app](https://docs.nops.app)** · [Project status](https://docs.nops.app/get-started/status) · [Guides](https://docs.nops.app/guides) · [Self-hosting](https://docs.nops.app/self-hosting) · [API reference](https://docs.nops.app/api)

N-Ops is in early development. Some screens are connected to the
[Main API](https://github.com/Neko-Nik-Org/N-Ops-Main-API), some are previews on sample data and others
are planned; [Project status](https://docs.nops.app/get-started/status) lists which is which.

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query · Jotai · React Router ·
React Hook Form + Yup · Recharts · Vitest + Testing Library · oxlint

## Quick start

### Requirements

- Node.js 22+ and npm
- A running [N-Ops Main API](https://github.com/Neko-Nik-Org/N-Ops-Main-API), whose
  `ALLOWED_ORIGINS` includes this UI's origin (for example `http://localhost:5173`)

### Local development

```bash
git clone https://github.com/Neko-Nik-Org/N-Ops-Admin-UI.git
cd N-Ops-Admin-UI
cp .env.example .env    # set VITE_API_BASE_URL and VITE_TURNSTILE_SITE_KEY
npm install
npm run dev             # http://localhost:5173
```

| Script              | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the Vite dev server                        |
| `npm run build`     | Type-check and build for production into `dist/` |
| `npm run preview`   | Serve the production build locally               |
| `npm run lint`      | Lint with oxlint                                 |
| `npm run typecheck` | Run the TypeScript checks                        |
| `npm run test`      | Run the test suite (Vitest)                      |

### Docker

Images are published to Docker Hub as
[`neko7nik/n-ops-admin-ui`](https://hub.docker.com/r/neko7nik/n-ops-admin-ui).

```bash
cp .env.example .env    # set API_BASE_URL and TURNSTILE_SITE_KEY
docker compose up -d    # serves on http://127.0.0.1:8080
```

To build the image yourself, run `docker build -t neko7nik/n-ops-admin-ui:latest .`.

The container binds to `127.0.0.1` only. In production, put a reverse proxy (nginx, Caddy,
Cloudflare Tunnel, …) in front of it to handle TLS.

## Configuration

The container reads its settings **when it starts**; none are baked into the build:

| Docker (`.env` / compose) | Local dev (`.env`, Vite)  | Description                                                                   |
| ------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| `API_BASE_URL`            | `VITE_API_BASE_URL`       | Main API base URL, no trailing slash. **Required.**                           |
| `TURNSTILE_SITE_KEY`      | `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key for the login widget. **Required.**             |
| —                         | `DEV_ALLOWED_HOSTS`       | Optional. Extra dev-server hostnames, comma-separated (e.g. when tunnelling). |

The container won't start if a required value is missing. `.env.example` uses Cloudflare's
always-pass **test** Turnstile key. For production, get a real site key scoped to your admin domain.

## Security

This UI is the front door to infrastructure credentials and privileged operations. Until a security
review and production-readiness statement are published, evaluate it carefully before using it
for production infrastructure.

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md), not in public issues.
**Never post real production secrets, session tokens, private keys, or credentials** in issues,
pull requests, or public discussions.

## Contributing

Contributions, bug reports, feature proposals, and documentation improvements are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) to get started, and please follow the
[Code of Conduct](CODE_OF_CONDUCT.md). Notable changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Links

|                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Documentation**       | [Home](https://docs.nops.app) · [Get started](https://docs.nops.app/get-started) · [Quickstart](https://docs.nops.app/get-started/quickstart) · [Project status](https://docs.nops.app/get-started/status) · [Architecture](https://docs.nops.app/get-started/concepts/architecture) · [Guides](https://docs.nops.app/guides) · [Self-hosting](https://docs.nops.app/self-hosting) · [Push gateway](https://docs.nops.app/self-hosting/push-gateway) · [Agent](https://docs.nops.app/agent) · [API](https://docs.nops.app/api) · [Mobile](https://docs.nops.app/mobile) · [Security](https://docs.nops.app/security) · [Contributing](https://docs.nops.app/contributing) · [Changelog](https://docs.nops.app/changelog) |
| **Repositories**        | [Main API](https://github.com/Neko-Nik-Org/N-Ops-Main-API) · [Admin UI](https://github.com/Neko-Nik-Org/N-Ops-Admin-UI) · [Mobile App](https://github.com/Neko-Nik-Org/N-Ops-Mobile-App) · [Push API](https://github.com/Neko-Nik-Org/N-Ops-Push-API) · [Agent](https://github.com/Neko-Nik-Org/N-Ops-Agent) · [Docs](https://github.com/Neko-Nik-Org/N-Ops-Docs) · [Website](https://github.com/Neko-Nik-Org/N-Ops-WebSite) · [PLD Cron](https://github.com/Neko-Nik-Org/N-Ops-PLD-Cron) · [Organization](https://github.com/Neko-Nik-Org)                                                                                                                                                                              |
| **Docker images**       | [Main API](https://hub.docker.com/r/neko7nik/n-ops-main-api) · [Admin UI](https://hub.docker.com/r/neko7nik/n-ops-admin-ui) · [PLD Cron](https://hub.docker.com/r/neko7nik/n-ops-pld-cron)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Website**             | [nops.app](https://nops.app) · [Pricing](https://nops.app/pricing) · [Roadmap](https://nops.app/roadmap) · [FAQ](https://nops.app/faq) · [Waitlist](https://nops.app/waitlist) · [Press](https://nops.app/press) · [YouTube](https://www.youtube.com/watch?v=ljCA4-unSYY)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Help**                | [Contact](https://nops.app/contact) · [Feedback](https://nops.app/feedback) · [Issues](https://github.com/Neko-Nik-Org/N-Ops-Main-API/issues) · [Releases](https://github.com/Neko-Nik-Org/N-Ops-Main-API/releases) · [Report a vulnerability](https://nops.app/security)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Support the project** | [GitHub Sponsors](https://github.com/sponsors/Neko-Nik) · [Buy Me a Coffee](https://buymeacoffee.com/nekonik) · [PayPal](https://paypal.me/tnr777)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Legal**               | [Privacy](https://nops.app/privacy) · [Terms](https://nops.app/terms) · [GPL v3.0](https://nops.app/gpl)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Company**             | [Neko Nik](https://nekonik.org) · [YSPL](https://www.yukthi.com)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

## License

This project is released under the GNU General Public License v3.0. See [LICENSE](LICENSE) for
details.
