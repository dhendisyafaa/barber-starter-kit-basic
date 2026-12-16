# Repository Agent Instructions

## Framework documentation
This repository uses a Next.js 16 release line with breaking changes. Before changing framework APIs, read the relevant installed guide under `node_modules/next/dist/docs/` and follow current deprecation guidance. Do not rely only on remembered Next.js conventions.

## Project rules
- Read `docs/product-scope.md`, `docs/ai-agent-execution.md` and `todo.md` before starting productization work.
- Work from GitHub issues and acceptance criteria.
- Never use production credentials or run destructive migrations/seeds against production.
- Keep secrets server-only and never commit real credentials.
- Add tests with behavior changes.
