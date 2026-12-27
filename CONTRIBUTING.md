# Contributing

Bug reports and focused pull requests are welcome.

## Setup & verification

Use a Node.js release supported by both DSH and the [plugin](./package.json).

```sh
npm ci
npm run verify
```

`npm run verify` runs TypeScript checks, tests, a production build, package
and documentation checks, `npm ls --depth=0` and `npm audit --omit=dev`.
The audit requires registry access. Package checks also read the Git history.

## Compatibility checks

Keep `engines.dsh` and the DSH peer ranges in sync. Check the oldest supported
release and the target release with their own dependencies. Install the packed
archive in a disposable Web profile. Check the installed version, open
**Usage Statistics** and save, reload and reset a test price. Record standalone
Web, bundled Web and native Desktop results separately below.

<details>
<summary>Test results for plugin 0.1.4</summary>

| Environment | DSH releases checked |
| --- | --- |
| Standalone Web | `0.2.2-rc.5`, `0.3.0-rc.5`, `0.4.0-alpha.1` through `0.4.0-alpha.3`, `0.4.0-rc.1` |
| Web runtime bundled with Windows Desktop | `0.3.0-rc.5`, `0.4.0-rc.1` |

DSH `0.3.0-rc.5` and `0.4.0-rc.1` require Node.js `^24.22.3 || >=26.13.1`.
Checks covered installation and the empty dashboard. On both DSH `0.4.0-rc.1`
runtimes we also saved, reloaded and reset a custom price.
The native Desktop window was not tested.

</details>

## Guidelines

- Source code lives in `src/`, tests in `test/`, and built output in `lib/`.
- Keep English and Simplified Chinese UI strings (`src/locale.ts`) and READMEs in sync.
- Avoid breaking existing loader IDs, Typed Remote namespaces, or persisted storage keys without a clear reason and tests.
- Set `DSH_HOME` to a disposable directory before testing installation.
- Omit personal session logs, prompts, or credentials from bug reports.
