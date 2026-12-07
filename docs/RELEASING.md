# Release checklist

The package is `@gooosie/dsh-usage-statistics`. Keep the version in `package.json`,
`package-lock.json` and the changelog in sync. Use the DSH version declared in
`engines.dsh` for integration checks.

## Local checks

```sh
npm ci
npm run verify
npm pack --dry-run --json
```

Write release archives to a directory outside the checkout:

```powershell
$releaseDirectory = Join-Path ([IO.Path]::GetTempPath()) 'dsh-usage-statistics-release'
New-Item -ItemType Directory -Path $releaseDirectory -Force | Out-Null
npm pack --pack-destination $releaseDirectory
```

The archive must contain exactly nine files: the three built JS entry points,
the bundle patch, package manifest, both READMEs, MIT license and third-party
notices. Tests, source, local profiles, credentials, logs and release reports
stay out of npm. Confirm the archive includes Zod's MIT notice and that the
CC Switch attribution matches the pinned source revision. Keep local test logs,
debug screenshots, browser state, audit reports and temporary profiles outside
the checkout. Documentation screenshots belong in `docs/images/` and must use
synthetic data. Confirm `git status --short` contains only intended source changes.

## DSH integration

Use a new temporary directory for `DSH_HOME` and restore the previous environment
value afterwards. Never point this check at an existing user home. In PowerShell:

```powershell
$previousDshHome = $env:DSH_HOME
$releaseHome = Join-Path ([IO.Path]::GetTempPath()) ('dsh-usage-statistics-' + [guid]::NewGuid())
try {
  $env:DSH_HOME = $releaseHome
  dsh plugin --profile web add '<absolute-path-to-packed-tgz>'
  dsh --profile web --dump-config
  dsh --profile web --port 0 --no-open
  # After stopping the server:
  dsh plugin --profile web remove '@gooosie/dsh-usage-statistics'
  dsh --profile web --dump-config
} finally {
  $env:DSH_HOME = $previousDshHome
}
```

Confirm installation has no bundle warning, composed config has exactly one
enabled `usage-ledger` entry owned by the scoped package, the browser client
loads, and all four package-owned Typed Remote methods work. Exercise filters,
price save/reset, refresh and restart persistence. Check browser errors, denied
session access and that uninstall removes the dependency, bundle and entry.
Desktop uses the same browser surface, but requires a separate Desktop smoke
check through the application's plugin manager before claiming native-shell
verification. The global npm CLI refuses the reserved `desktop` profile.

## Registry and source hosting

```sh
npm whoami
npm view @gooosie/dsh-usage-statistics version --registry=https://registry.npmjs.org
git status --short
```

For the first release the name lookup should return E404; authentication or
network errors do not prove name availability. The scoped owner is `gooosie`.
For later releases choose an unpublished semver version and update both lockfile
and changelog.

Before publishing, create or confirm the intended public GitHub repository
`gooosie/dsh-usage-statistics`, ensure package metadata and the local Git remote
point to it, and review the complete Git history for private information.
Check that the repository and README, Issues and documentation links are public
and accessible. Enable private vulnerability reporting if available. Run CI in
the remote repository and record Desktop verification separately from Web.

Commit the reviewed changes, create the matching `v<version>` tag, push the
source and tag, then publish the reviewed archive with
`npm publish <archive> --access public`.

Verify registry version, latest dist-tag, bundle metadata and tarball URL; install
the registry package in a fresh profile; confirm the remote commit and tag match
the release and the worktree is clean. Record the evidence in the release report.
