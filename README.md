# DSH Usage Statistics

**English** | [简体中文](README.zh-CN.md)

A community plugin for DeepSeek Harness that shows request usage, token trends,
cache hit rates and estimated costs from your session store. Open **Usage
Statistics** under **Plugins** in the sidebar. Filter by date, provider, model or
request status, drill into a chart bucket, and open the original session from a
request row. English and Simplified Chinese are supported.

![Usage Statistics with DeepSeek and OpenAI demo data](https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-en.png)

*302 synthetic requests using `deepseek-account` / `deepseek-flash` and
`openai-codex` / `gpt-6.2-sol`, arranged in consecutive provider periods.*

This is an unofficial plugin, independent of DeepSeek. Verified with DSH
**0.2.2-rc.5 Web and Desktop**. CLI use requires **Node.js 24.9.0+**.

## Install

Open **Plugins** in the Desktop app, choose the option to install an existing
plugin, and enter:

```text
@gooosie/dsh-usage-statistics
```

For Web, use the CLI:

```sh
dsh plugin --profile web add @gooosie/dsh-usage-statistics
```

Restart the corresponding DSH instance if requested after installation. Desktop
owns its profile and must be managed through the app's plugin manager. No manual
profile entry or second installer is needed.

For a source checkout, run `npm ci` and `npm run build`, then install it locally:

```sh
dsh plugin --profile web add 'link:<absolute-path-to-this-checkout>'
```

## Usage and pricing

- Reads recorded model attempts from the current profile's session store,
  respecting DSH session access. Retries count individually; inherited branch
  history does not count again. Missing measurements display `—`.
- Total tokens include fresh input, cache reads, cache writes and output. Cache
  hit rates are weighted by known input usage. Date ranges use the browser's
  local time zone; DeepSeek tariffs use Beijing time.
- Costs are USD estimates from recorded tokens and built-in or custom rates,
  not provider invoices. Unknown usage or prices remain unpriced. Subscription
  requests are valued at equivalent API rates, not subscription charges.
- Open **Pricing** to add or edit rates in USD per million tokens. A blank
  provider applies to all providers for that model. Provider-specific prices
  take precedence; saved edits override profile configuration. Reset removes
  the saved edit. Current overrides also recalculate historical estimates.
- Manual prices stay in DSH storage; display preferences stay in the browser.
  The plugin sends no usage telemetry and makes no external pricing requests.

Built-in GPT, Claude and Gemini standard short-context rates come from a pinned
[CC Switch catalog](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801).
Long-context premiums, special service tiers and non-token charges are not
included. Prices are bundled snapshots, not live quotes.

[DeepSeek tariffs](https://api-docs.deepseek.com/quick_start/pricing/) use peak
hours of 09:00–12:00 and 14:00–18:00 Beijing time, Monday–Friday, excluding Chinese
public holidays; all other times cost 50% of peak rates. The plugin includes
the [2026](https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html)
and [2027](https://www.dxh.gov.cn/ZWGK/zc_zwgk/ZFWJ/TZGG/202611/t20261106_2875104.shtml)
holiday calendars and the August 17 / September 10, 2026 tariff changes. Earlier
DeepSeek requests stay unpriced unless an override is provided. Future holiday
calendars require a plugin update. The request start time selects the tariff,
falling back to its recorded time.

Advanced users can override the automatically installed entry in their profile's
`cordis.patch.yml`. This patch updates the existing entry:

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

Remove the package through **Plugins** in Desktop. For Web:

```sh
dsh plugin --profile web remove @gooosie/dsh-usage-statistics
```

Restart DSH if requested. Saved prices and browser
preferences are retained; uninstall does not delete session history.

## Development and license

See [Contributing](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md),
[Security](https://github.com/gooosie/dsh-usage-statistics/blob/main/SECURITY.md),
[Changelog](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md)
and the [release checklist](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/RELEASING.md).

The overview, trend chart and request log were inspired by
[CC Switch's Usage Statistics](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/4-proxy/4.4-usage.md).

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
