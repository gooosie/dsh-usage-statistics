<div align="center">

# DSH 用量统计

直接从本地会话库分析 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的模型请求、Token 趋势、缓存命中率与估算成本。

[![npm](https://img.shields.io/npm/v/@gooosie/dsh-usage-statistics?style=flat-square&color=0891b2&label=npm)](https://www.npmjs.com/package/@gooosie/dsh-usage-statistics)
[![License](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](./LICENSE)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-Community%20Plugin-0f172a?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)

**简体中文** · [English](./README.md) · [进阶指南](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.zh-CN.md)

</div>

<p align="center">
  <img src="https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-zh-CN.png" alt="DSH 用量统计页面，展示顶部概览指标、近 7 天 Token 趋势图与下方请求日志" width="100%">
</p>

## 核心特性

| 功能 | 说明 |
| --- | --- |
| **多维度概览与趋势** | 按当天、近 7 天、近 30 天或近 90 天查看 **总成本**、**总请求数**、**真实消耗 Tokens** 与 **缓存命中率**，点击顶部指标卡即可切换趋势图。 |
| **图表下钻与汇总视图** | 点击趋势图中的任意柱条即可锁定对应时段，并支持在 **请求日志**、**供应商** 与 **模型** 视图间自由切换对比。 |
| **单次请求明细与回溯** | 支持按供应商、模型或状态筛选；展开任意请求即可查看新增输入、输出、缓存命中、缓存写入、输出速度与首字耗时（TTFT），点击 **打开会话** 直达原对话。 |
| **内置与自定义定价** | 内置常见 GPT、Claude、Gemini 单价以及 DeepSeek 北京时间峰谷计价；支持按模型或供应商自定义价格并即时重算历史成本。 |
| **纯本地与双语支持** | 仅读取当前你有权访问的本地会话，不上传数据、不联网拉取价格；支持简体中文与英文界面。 |

## 安装

### 桌面版

打开 **插件 → 添加插件**，粘贴下方完整包名并安装，按提示重启 DSH 即可。后续可在插件详情页检查更新。

```text
@gooosie/dsh-usage-statistics
```

### Web / CLI 版

在运行 DSH 的主机上执行以下命令，完成后重启 Web 服务：

```sh
dsh plugin --profile web add "@gooosie/dsh-usage-statistics"
```

## 使用方式

安装完成后，在左侧栏打开 **用量统计**：

1. **选择范围与指标** — 在左上角切换当天、近 7 / 30 / 90 天，点击顶部指标卡切换趋势图维度。
2. **查看用量明细** — 点击趋势图中的任意柱条筛选该时段，或切换到 **供应商** / **模型** 视图点击对应条目查看关联请求。
3. **查看明细并回溯对话** — 在 **请求日志** 中展开任意记录即可查看完整 Token 拆分与耗时指标，点击 **打开会话** 直接回到当时对话。

## 定价与成本估算

- **API 折算口径：** **总成本** 按模型 API 单价折算为美元（订阅请求也会按同等单价估算，便于横向对比），不代表实际扣费；真实费用请以供应商账单为准。
- **「—」含义：** 成本列显示 `—` 表示该条请求缺少用量或定价数据，暂时无法估算；总成本仅累加有估算结果的请求。
- **内置价目表：** 随插件提供 GPT、Claude、Gemini 常见模型单价，以及自动区分工作日峰谷与节假日的 DeepSeek 计价规则（详见 [进阶指南](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.zh-CN.md#统计与定价说明)）。
- **自定义单价：** 点击右上角 **模型定价**，通过 **新增定价** 或编辑已有条目按「美元／百万 Tokens」填写。留空供应商即可作为模型通用价，填写供应商则优先匹配该渠道；保存后立即重算历史成本，点击 **恢复默认** 可随时撤销覆盖。

## 卸载

卸载插件不会删除或修改你的会话历史。

- **桌面版：** 在 **插件** 页面移除 `@gooosie/dsh-usage-statistics`，按提示重启。
- **Web / CLI 版：** 执行以下命令并重启 DSH：

```sh
dsh plugin --profile web remove "@gooosie/dsh-usage-statistics"
```

## 更多文档与致谢

- **[进阶指南](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/advanced.zh-CN.md)** — 兼容性排查、统计口径、DeepSeek 峰谷日历、`cordis.patch.yml` 预设定价与源码构建。
- **[更新日志](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md)** · **[参与贡献](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md)** · **[第三方许可](./THIRD_PARTY_NOTICES.md)** · **[MIT 许可证](./LICENSE)**
- 页面布局灵感参考自 [CC Switch 用量统计](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.4-usage.md)。非官方社区插件，与 DeepSeek 无官方关联。
