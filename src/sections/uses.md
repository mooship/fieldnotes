## Hardware

- MacBook Air M4 with 16GB of memory and 512GB of storage, running macOS.
- It's my only computer. If I ever had to switch from macOS, I'd go with Fedora Workstation.

## Editor

- [VS Code](https://code.visualstudio.com). Hard to beat the extension ecosystem.

## Terminal

- [Ghostty](https://ghostty.org): native and GPU-accelerated, with no Electron.
- Zsh with the [Starship](https://starship.rs) prompt.

## Languages and frameworks

- TypeScript is what I reach for first, for almost anything. With [Hono](https://hono.dev) and one of the serverless databases below, it covers most of what I build.
- React or [Astro](https://astro.build) for anything on the web.
- Node and pnpm as standard, and lately I've been trying out [Bun](https://bun.sh).
- .NET and C# at work.

## Infrastructure

- Cloudflare (Workers, D1, R2) is my default for hosting and storage: deploys are fast and the free tier is generous.
- PostgreSQL on [Neon](https://neon.tech) when a project needs a relational database.
- [Tailscale](https://tailscale.com) for reaching my own machines from anywhere. It just works, which is the highest praise I have for networking.
- A Google Cloud e2-micro VM runs [Gatus](https://gatus.io) to watch my sites, and it sends push notifications through [ntfy](https://ntfy.sh) when something goes down.

## AI

- [Claude Code](https://claude.ai/code) writes much of the code on this site. It has to write the tests first, and every change passes the full set of checks before it merges.
