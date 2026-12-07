# Contributing

Use Node.js 24.9.0 or newer and DSH 0.2.2-rc.5. This plugin follows the
pre-release DSH contracts tested here; do not widen compatibility ranges without
testing the target release.

```sh
npm ci
npm run verify
```

`verify` checks TypeScript, runs the tests, rebuilds the package, validates npm
contents and remote descriptors, rejects generated or private files in the source
tree, validates documentation links, scans source and Git history for common
secrets and personal paths, checks installed dependencies, and audits production
dependencies. The scan is a release aid, not a guarantee that every secret can be
detected. CI runs the same command on Windows and Linux.

Source lives in `src/`, tests in `test/`, and generated npm output in `lib/`.
Keep English and Chinese UI copy and READMEs in sync. Loader IDs, remote
namespaces and persisted storage keys are compatibility surfaces; preserve them
across releases unless a change is deliberate and tested.

For an installation check, pack the project and install the resulting archive in
a disposable `DSH_HOME`, with the profile named `web`. Never test installation
against your everyday profile. Check the actual browser UI, remote calls, save
and reset of prices, restart persistence, access restrictions and uninstall.
See [the release checklist](docs/RELEASING.md).

Submit focused changes with Conventional Commit titles. Include the behavior
changed and how it was verified. Reports should use synthetic sessions and must
omit prompts, credentials and private session logs.
