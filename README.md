<div align="center">

# DSH Usage Statistics

Track model requests, token trends, cache hit rates, and estimated costs from your local [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) sessions.

[![npm](https://img.shields.io/npm/v/@gooosie/dsh-usage-statistics?style=flat-square&color=0891b2&label=npm)](https://www.npmjs.com/package/@gooosie/dsh-usage-statistics)
[![License](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](./LICENSE)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Community%20Plugin-0f172a?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)

[简体中文](./README.zh-CN.md) · **English** · [Advanced Guide](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.md)

</div>

<p align="center">
  <img src="https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-en.png" alt="DSH Usage Statistics dashboard showing overview metrics, daily token trend chart, and request logs" width="100%">
</p>

## Features

| Capability | Description |
| --- | --- |
| **Overview & Trend Charts** | Monitor **Total cost**, **Total requests**, **Total tokens**, and **Cache hit rate** across Today or the last 7, 30, or 90 days. Click any metric card to switch the chart. |
| **Interactive Drill-Down** | Click any bar in the trend chart to narrow the breakdown below to that time bucket, or switch between **Request logs**, **Providers**, and **Models**. |
| **Per-Request Diagnostics** | Filter by provider, model, or status; expand any request to inspect uncached input, output, cache hit, cache write, output speed (`tok/s`), and estimated TTFT — then click **Open session** to return to the chat. |
| **Built-in & Custom Pricing** | Includes standard API rates for common GPT, Claude, and Gemini models plus automatic DeepSeek peak/off-peak pricing. Customize rates per model or provider with instant historical recalculation. |
| **Local-First & Bilingual** | Reads only local sessions you can access — no telemetry, no data uploads, and no external pricing lookups. Supports English and Simplified Chinese. |

## Installation

### Desktop

Open **Plugins → Add plugin**, paste the package name below, and install. Restart DSH if prompted. You can check for updates anytime from the plugin details page.

```text
@gooosie/dsh-usage-statistics
```

### Web / CLI

Run the following command on the host running DSH, then restart the Web service:

```sh
dsh plugin --profile web add "@gooosie/dsh-usage-statistics"
```

## Usage

Open **Usage Statistics** from the sidebar:

1. **Choose a range & metric** — Pick Today or the last 7, 30, or 90 days at the top, and select a summary card to switch the trend chart.
2. **Drill into usage** — Click any chart bar to isolate that hour or day, or switch to **Providers** / **Models** and click a row to filter matching requests.
3. **Trace back to the chat** — Expand any entry under **Request logs** for full token splits and timing metrics, then click **Open session** to jump directly to the original conversation.

## Pricing & Cost Estimation

- **API-rate estimates:** **Total cost** estimates the USD value of your requests at API rates, including subscription usage, so you can compare models on one scale. It is an estimate rather than a bill — always check your provider's invoice for actual charges.
- **Unpriced requests (`—`):** A dash in the cost column indicates missing token or pricing data for that request. Only priced requests contribute to **Total cost**.
- **Built-in rates:** Ships with standard API pricing for GPT, Claude, and Gemini models alongside automatic Beijing-time peak/off-peak rates for DeepSeek (details in the [Advanced Guide](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.md#pricing--calculation)).
- **Custom pricing:** Click **Pricing** in the top right, then choose **Add price** or edit an existing row (in USD per million tokens). Leave the provider blank for a model-wide default, or specify a provider to override it. Saving recalculates historical estimates immediately; click **Restore default** to revert an entry.

## Uninstall

Uninstalling does not touch your session history.

- **Desktop:** Remove `@gooosie/dsh-usage-statistics` on the **Plugins** page and restart if prompted.
- **Web / CLI:** Run the command below and restart DSH:

```sh
dsh plugin --profile web remove "@gooosie/dsh-usage-statistics"
```

## Documentation & Credits

- **[Advanced Guide](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.md)** — Compatibility troubleshooting, counting rules, DeepSeek tariff calendar, `cordis.patch.yml` presets, and source builds.
- **[Changelog](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md)** · **[Contributing](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md)** · **[Third-Party Notices](./THIRD_PARTY_NOTICES.md)** · **[MIT License](./LICENSE)**
- Dashboard layout inspired by [CC Switch Usage Statistics](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/4-proxy/4.4-usage.md). Community plugin, not affiliated with or endorsed by DeepSeek.
