# DSH 用量统计

[English](README.md) | **简体中文**

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 社区插件，直接从本地会话库统计模型请求、Token 趋势、缓存命中率与估算成本。

![DSH 用量统计](https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-zh-CN.png)

## 功能

- **用量概览与趋势图** — 支持按当天、近 7 天、近 30 天或近 90 天查看总成本、总请求数、Token 消耗与缓存命中率；点击趋势图柱条即可下钻对应时段。
- **请求日志与多维视图** — 查看单次请求的 Token 拆分、输出速度与首字耗时（TTFT），支持切换「供应商」和「模型」汇总视图、按供应商 / 模型 / 状态筛选，并可直接跳转回原会话。
- **内置与自定义定价** — 内置常见 GPT、Claude、Gemini 与 DeepSeek 模型价格（支持 DeepSeek 峰谷计价），可在右上角「模型定价」随时新增或修改。
- **纯本地运行** — 不上传任何用量数据，也不发起外部价格请求；支持简体中文与英文界面。

## 环境要求

- DeepSeek Harness Web 或桌面版支持 0.3.x（从 `0.3.0-rc.2` 起）和 0.2.x（从 `0.2.2-rc.5` 起）。
  Web 端还支持从 `0.4.0-alpha.1` 起的 0.4.x，包括 `0.4.0-rc.1`。
- CLI / Web 端需要 Node.js `>=24.9.0`，同时须满足宿主要求。DSH `0.4.0-rc.1` 和 `0.3.0-rc.2` 需要
  `^24.22.3 || >=26.13.1`。桌面版自带 Node.js。

## 安装

### Desktop 桌面端

在桌面端打开「插件」，选择安装现有插件，输入：

```text
@gooosie/dsh-usage-statistics
```

### Web / CLI

```sh
dsh plugin --profile web add @gooosie/dsh-usage-statistics
```

按提示重启 DSH 后，在左侧栏「插件」下方打开「用量统计」即可使用。

### 从源码安装

```sh
npm ci
npm run build
dsh plugin --profile web add 'link:<插件目录的绝对路径>'
```

## 统计与定价说明

- **成本估算** — 按记录的 Token 用量与 API 单价估算（美元），订阅类请求同样按同等 API 单价折算，方便参考对比。
- **内置价目** — GPT、Claude、Gemini 标准单价参考 [CC Switch 价目表](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801)；[DeepSeek 定价](https://api-docs.deepseek.com/quick_start/pricing/) 自动按北京时间区分峰谷（工作日 9:00–12:00、14:00–18:00 为高峰，其余时间及 2026–2027 年中国法定节假日按 50% 闲时计价）。
- **自定义定价** — 点击右上角「模型定价」可按美元 / 百万 Tokens 新增或修改单价。供应商留空即作为该模型的全局默认价，填写供应商则优先匹配对应渠道；修改后立即重算历史统计，随时可恢复默认。
- **统计口径** — 请求重试单独计数，分支继承的历史消息不重复计入；总 Tokens 包含新增输入、输出、缓存命中与缓存写入。

也可以在 Profile 的 `cordis.patch.yml` 中预设单价覆盖：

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

## 卸载

桌面端在「插件」中移除 `@gooosie/dsh-usage-statistics`；Web 端运行：

```sh
dsh plugin --profile web remove @gooosie/dsh-usage-statistics
```

按提示重启 DSH，卸载不会删除会话历史。

## 开发与致谢

- 参见 [贡献说明](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md) 与 [更新日志](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md)。
- 页面布局参考了 [CC Switch 用量统计](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.4-usage.md)。
- 非官方社区插件，与 DeepSeek 无官方关联。

[MIT](LICENSE) · [第三方许可与来源](THIRD_PARTY_NOTICES.md)
