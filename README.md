<div align="center">
  <a href="https://nops.app">
    <img alt="N-Ops" src="https://docs.nops.app/img/logo.svg" width="300px">
  </a>
  <br>
  <strong>The web admin console for N-Ops, the open-source infrastructure control plane.</strong>
  <br>
  <strong>Manage servers, access, approvals and your vault from one place.</strong>
</div>
<br>
<p align="center">
  <a href="https://github.com/Neko-Nik-Org/N-Ops-Admin-UI/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/Neko-Nik-Org/N-Ops-Admin-UI" alt="License">
  </a>
  <img src="https://img.shields.io/github/languages/code-size/Neko-Nik-Org/N-Ops-Admin-UI" alt="GitHub code size">
  <img src="https://img.shields.io/github/commit-activity/w/Neko-Nik-Org/N-Ops-Admin-UI" alt="GitHub commit activity">
  <img src="https://img.shields.io/github/last-commit/Neko-Nik-Org/N-Ops-Admin-UI" alt="GitHub last commit">
  <a href="https://github.com/Neko-Nik-Org/N-Ops-Admin-UI/issues">
    <img src="https://img.shields.io/github/issues/Neko-Nik-Org/N-Ops-Admin-UI" alt="GitHub issues">
  </a>
  <a href="https://github.com/Neko-Nik-Org/N-Ops-Admin-UI/pulls">
    <img src="https://img.shields.io/github/issues-pr/Neko-Nik-Org/N-Ops-Admin-UI" alt="GitHub pull requests">
  </a>
  <a href="https://github.com/Neko-Nik-Org/N-Ops-Admin-UI/releases">
    <img src="https://img.shields.io/github/v/release/Neko-Nik-Org/N-Ops-Admin-UI.svg?style=flat" alt="GitHub Release">
  </a>
</p>

_N-Ops Admin UI_ is the web console for [N-Ops](https://nops.app), built by Neko Nik in partnership with YSPL. It talks to the [Main API](https://github.com/Neko-Nik-Org/N-Ops-Main-API) and runs as a small container you put behind your own reverse proxy.

N-Ops is in early development. Some screens are connected to the Main API, some are previews on sample data and others are planned; [Project status](https://docs.nops.app/get-started/status) lists which is which.

## Full Documentation

- **Website:** [nops.app](https://nops.app)
- **Docs:** [docs.nops.app](https://docs.nops.app)
- **Docs repo:** [github.com/Neko-Nik-Org/N-Ops-Docs](https://github.com/Neko-Nik-Org/N-Ops-Docs)

Docker images are published as [`neko7nik/n-ops-admin-ui`](https://hub.docker.com/r/neko7nik/n-ops-admin-ui).

---

## **Security**

This UI is the front door to infrastructure credentials and privileged operations. Until a security review and production-readiness statement are published, evaluate it carefully before using it for production infrastructure.

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md), not in public issues. **Never post real production secrets, session tokens, private keys, or credentials** in issues, pull requests, or public discussions.

---

## **Contributing**

Bug reports, feature proposals and documentation improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Notable changes are in [CHANGELOG.md](CHANGELOG.md).

---

## **License**

- **Code (Software)**: Licensed under [GPL-3.0](LICENSE)
