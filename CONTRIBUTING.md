# Contributing

Bug reports and focused pull requests are welcome.

## Setup & verification

Use Node.js `^24.22.3 || >=26.13.1` to develop against DSH `0.4.0-alpha.1`.
For compatibility changes, also check DSH `0.2.2-rc.5` with its own dependencies.
Keep `engines.dsh` and the DSH peer ranges in sync.

```sh
npm ci
npm run verify
```

`npm run verify` runs TypeScript type-checking, unit tests, production build, and package checks.

## Guidelines

- Source code lives in `src/`, tests in `test/`, and built output in `lib/`.
- Keep English and Simplified Chinese UI strings (`src/locale.ts`) and READMEs in sync.
- Avoid breaking existing loader IDs, Typed Remote namespaces, or persisted storage keys without a clear reason and tests.
- When testing local installation, use a separate `DSH_HOME` directory rather than your main profile.
- Omit personal session logs, prompts, or credentials from bug reports.
