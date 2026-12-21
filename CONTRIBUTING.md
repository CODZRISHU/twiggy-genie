# Contributing to Twiggy Genie

## Development Workflow
1. Create a feature branch from `main`.
2. Keep changes scoped and update shared Zod schemas in `packages/shared` first.
3. Run checks before committing:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
4. Never commit `.env`, API keys, tokens, or database credentials.

## Commit Convention
Follow Conventional Commits:
- `feat(api): ...`
- `feat(mcp): ...`
- `feat(web): ...`
- `fix(security): ...`
- `test: ...`
- `docs: ...`
- `chore: ...`
