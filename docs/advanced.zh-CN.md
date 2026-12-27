# DSH 用量统计 — 进阶指南

[返回使用说明](../README.zh-CN.md) · [English](advanced.md)

## 兼容性与排查

### 安装时提示插件不兼容

- **桌面版：** 打开 **插件**，在插件详情页检查更新并按提示重启。桌面版内置运行环境，无需额外安装 Node.js。
- **Web 版：** 若插件刚发布新版本，pnpm 的新版本冷却期可能会暂时选中旧版。可[等待一天](https://pnpm.io/settings/dependency-resolution#minimumreleaseage)后按[安装说明](../README.zh-CN.md#web--cli-版)重试。

<details>
<summary>在 Web 版检查已安装版本或指定版本安装</summary>

查看当前 DSH 与已安装插件的版本：

```sh
dsh --version
dsh plugin --profile web list --depth 0
```

如需立即安装经验证的最新版本，可显式指定版本号（指定版本可能使 pnpm 绕过该版本的冷却期，请先确认你信任该发布）：

```sh
dsh plugin --profile web add "@gooosie/dsh-usage-statistics@0.1.4"
```

安装后重启 Web 服务，再打开 **用量统计** 页面。

</details>

完整兼容范围见 [package.json](../package.json)，各宿主环境的测试记录见 [CONTRIBUTING.md](../CONTRIBUTING.md#compatibility-checks)。

## 统计与定价说明

- **语言与时区：** 支持简体中文与英语，图表按浏览器本地时区划分时间桶。**请求日志** 可按供应商、模型或状态筛选，展示单次请求的 Token 明细、输出速度与首字耗时估算（TTFT）。
- **统计口径：** 每次重试单独计为一次请求，分支继承的历史消息只计一次。总 Token 数包含新增输入、输出、缓存命中与缓存写入。
- **成本估算：** **总成本** 按 API 单价折算为美元，订阅请求也按同一口径估算。缺少用量或价格数据时显示 `—`，且不计入总额。实际费用请以供应商账单为准。

### 价格来源与优先级

| 来源 | 说明 |
| --- | --- |
| **内置价目表** | 随插件发布。GPT、Claude、Gemini 常见标准单价参考 [CC Switch 价目表快照](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801)。 |
| **DeepSeek 峰谷计价** | 按北京时间（`UTC+8`）计算。内置规则自 2026 年 8 月 17 日起生效：工作日 `09:00–12:00` 与 `14:00–18:00` 按峰价计算，其余时段、周末及内置 2026–2027 年中国法定节假日按半价估算；更早的请求无内置 DeepSeek 估价。现行官方单价见 [DeepSeek 定价文档](https://api-docs.deepseek.com/quick_start/pricing/)。 |
| **界面自定义定价** | 在 **模型定价** 中按「美元／百万 Tokens」填写。留空供应商为模型通用价，指定供应商的价格优先级更高；保存后会立即重算历史成本，点击 **恢复默认** 即可移除该条自定义覆盖。 |

## 可选的 Web Profile 配置

如需在配置文件中预设某个供应商和模型的默认单价，可将以下片段写入 `$DSH_HOME/profiles/web/cordis.patch.yml`（若原文件为空列表 `[]` 则直接替换；已有 `usage-ledger` 条目时合并其中的 `pricing`，保留其余配置），重启 Web 服务生效。同一供应商和模型下，界面保存的自定义价格优先于配置文件预设。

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

> **卸载前注意：** 请先删除手动添加的 `usage-ledger` 条目（保留其他条目），避免 DSH 提示找不到对应插件。

## 从源码安装

在仓库根目录执行以下命令。Web profile 会直接链接到当前仓库，使用期间请保留目录，修改 `src/` 后需重新构建：

```sh
npm ci
npm run build
dsh plugin --profile web add .
```

## 开发与致谢

- 参见 [CONTRIBUTING.md](../CONTRIBUTING.md) 与 [CHANGELOG.md](../CHANGELOG.md)。
- 页面布局灵感参考自 [CC Switch 用量统计](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.4-usage.md)。
