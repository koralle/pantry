# Ultracite Reference

This project uses Ultracite with Oxlint and Oxfmt for automated linting and formatting. Most mechanical issues are automatically fixable.

## Commands

- Fix code: `pnpm run fix`（`vp check --fix`）
- Check for issues: `pnpm run check`（`vp check`）
- Lint only: `pnpm exec vp lint`
- Format only: `pnpm exec vp fmt`

Run `pnpm run fix` before committing and `pnpm run check` before completing code changes.
