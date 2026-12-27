# DSH Usage Statistics — Advanced Guide

[Back to README](../README.md) · [简体中文](advanced.zh-CN.md)

## Compatibility & Troubleshooting

### DSH reports an incompatible plugin

- **Desktop:** Open **Plugins** and check for updates on the plugin details page, then restart if prompted. Desktop bundles its own Node.js runtime.
- **Web:** If a new version was just published, pnpm's release cooldown may temporarily pick an older release. [Wait one day](https://pnpm.io/settings/dependency-resolution#minimumreleaseage) and run the [standard install](../README.md#web--cli) again.

<details>
<summary>Check installed versions or pin a tested release on Web</summary>

Inspect your DSH and installed plugin versions:

```sh
dsh --version
dsh plugin --profile web list --depth 0
```

If you need the latest tested release right away, install it explicitly (pinning may cause pnpm to bypass its minimum release age for this version—only do this if you trust the release):

```sh
dsh plugin --profile web add "@gooosie/dsh-usage-statistics@0.1.4"
```

Restart the Web service and open **Usage Statistics**.

</details>

See [package.json](../package.json) for declared compatibility ranges and [CONTRIBUTING.md](../CONTRIBUTING.md#compatibility-checks) for verified host results.

## Pricing & Calculation

- **Locale & time buckets:** Supports Simplified Chinese and English. Charts bucket timestamps in your browser's local time zone. **Request logs** can be filtered by provider, model, or status and display token breakdowns, output speed, and estimated TTFT per request.
- **Counting rules:** Each retry counts as a separate request. Inherited branch history is counted once. Total tokens include uncached input, output, cache reads, and cache writes.
- **Estimated cost:** Calculated in USD at API rates, including subscription usage. Requests without sufficient token or pricing data display `—` and are omitted from **Total cost**. Check your provider's bill for actual charges.

### Rate sources

| Source | Behavior |
| --- | --- |
| **Built-in catalog** | Ships with the plugin. Standard GPT, Claude, and Gemini rates use a [snapshot of the CC Switch catalog](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801). |
| **DeepSeek peak / off-peak** | Evaluated in Beijing time (`UTC+8`). Effective from August 17, 2026: weekdays `09:00–12:00` and `14:00–18:00` use peak rates; other hours, weekends, and holidays in the bundled 2026–2027 Chinese calendar use half price. Earlier requests have no built-in DeepSeek estimate. See [DeepSeek's pricing](https://api-docs.deepseek.com/quick_start/pricing/) for current official rates. |
| **Custom UI rates** | Entered in USD per million tokens under **Pricing**. Leave the provider blank for a model-wide price; a provider-specific price takes precedence. Saving recalculates historical estimates immediately, and **Restore default** removes the override. |

## Optional Web Profile Configuration

To predefine default prices for a provider and model, add the entry below to `$DSH_HOME/profiles/web/cordis.patch.yml` (replace an empty `[]` or merge into an existing `usage-ledger` entry while keeping other entries intact), then restart the Web host. Prices saved via the UI take precedence over profile defaults for the same provider and model.

```yaml
- id: usage-ledger
  config:
    pricing:
      - provider: my-provider
        model: my-model
        input: 1
        output: 2
        cacheRead: 0.1
        cacheWrite: 1
```

> **Before uninstalling:** Remove any `usage-ledger` entry you added manually (keeping other entries intact) so DSH does not warn about a missing plugin target.

## Install from Source

Run from the repository root. The Web profile links directly to this checkout—keep the directory in place and rebuild after modifying `src/`:

```sh
npm ci
npm run build
dsh plugin --profile web add .
```

## Development & Credits

- See [CONTRIBUTING.md](../CONTRIBUTING.md) and [CHANGELOG.md](../CHANGELOG.md).
- UI layout inspired by [CC Switch Usage Statistics](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/4-proxy/4.4-usage.md).
