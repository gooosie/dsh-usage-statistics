# DSH Usage Statistics

**English** | [简体中文](README.zh-CN.md)

A community plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) that tracks model requests, token trends, cache hit rates, and estimated costs directly from your local session store.

![DSH Usage Statistics](https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-en.png)

## Features

- **Overview & trends** — Track total cost, request count, token usage, and cache hit rate across Today or the last 7 / 30 / 90 days. Click any bar in the trend chart to drill into that time bucket.
- **Request logs & breakdowns** — Inspect per-request token splits, output speed, and TTFT, or switch to **Providers** and **Models** views. Filter by provider, model, or status, and jump straight back to the original session.
- **Editable model pricing** — Includes built-in API rates for common GPT, Claude, Gemini, and DeepSeek models (with DeepSeek peak/off-peak support). Add or override rates per model or provider in **Pricing**.
- **Local & bilingual** — Runs completely locally with no telemetry or external network requests. Supports English and Simplified Chinese.

## Requirements

- DeepSeek Harness Web or Desktop on 0.3.x from `0.3.0-rc.2` or 0.2.x from `0.2.2-rc.5`.
  Web also supports `0.4.0-alpha.1`, the only supported 0.4 prerelease so far.
- CLI / Web requires Node.js `>=24.9.0` and must meet the host's own requirements.
  DSH `0.4.0-alpha.1` and `0.3.0-rc.2` require `^24.22.3 || >=26.13.1`. Desktop bundles Node.js.

## Install

### Desktop

Open **Plugins** in the Desktop app, choose to install an existing plugin, and enter:

```text
@gooosie/dsh-usage-statistics
```

### Web / CLI

```sh
dsh plugin --profile web add @gooosie/dsh-usage-statistics
```

Restart DSH if prompted, then open **Usage Statistics** under **Plugins** in the sidebar.

### From source

```sh
npm ci
npm run build
dsh plugin --profile web add 'link:<absolute-path-to-this-checkout>'
```

## Pricing & Calculation

- **Estimated costs** — Computed in USD from recorded tokens and model API rates. Subscription requests are also valued at equivalent API rates for easy comparison.
- **Built-in rates** — Standard GPT, Claude, and Gemini rates come from the [CC Switch pricing catalog](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801). [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing/) automatically applies peak/off-peak rules (Beijing time, weekdays 09:00–12:00 and 14:00–18:00 at peak rates; 50% off-peak otherwise, including 2026–2027 Chinese public holidays).
- **Custom pricing** — Open **Pricing** in the top-right corner to add or edit rates in USD per million tokens. Leave the provider blank to apply to all providers for that model, or specify a provider to override it. Changes immediately recalculate historical totals and can be reset to defaults anytime.
- **Counting notes** — Retries are counted individually, while inherited branch history is not double-counted. Total tokens include uncached input, output, cache reads, and cache writes.

You can also preconfigure pricing overrides in your profile's `cordis.patch.yml`:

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

## Uninstall

Remove `@gooosie/dsh-usage-statistics` from **Plugins** in Desktop, or run:

```sh
dsh plugin --profile web remove @gooosie/dsh-usage-statistics
```

Restart DSH if prompted. Uninstalling does not delete your session history.

## Development & Credits

- See [Contributing](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md) and [Changelog](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md).
- UI layout inspired by [CC Switch Usage Statistics](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/4-proxy/4.4-usage.md).
- Unofficial community plugin, not affiliated with DeepSeek.

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
