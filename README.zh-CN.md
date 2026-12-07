# DSH 用量统计

[English](README.md) | **简体中文**

DeepSeek Harness 社区插件，从会话库统计模型请求、Token 趋势、缓存命中率和估算成本。
在侧栏「插件」下方打开「用量统计」，按日期、供应商、模型和请求状态筛选；
点击趋势图下钻明细，从请求行打开原会话。支持简体中文和英文。

![DeepSeek 与 OpenAI 演示数据的用量统计](https://raw.githubusercontent.com/gooosie/dsh-usage-statistics/main/docs/images/usage-statistics-zh-CN.png)

*截图使用 `deepseek-account` / `deepseek-flash` 和 `openai-codex` / `gpt-6.2-sol`
的 302 条合成请求，按供应商分为连续使用时段，所有数字仅用于演示。*

这是独立于 DeepSeek 的非官方插件。已实测 DSH **0.2.2-rc.5 Web 和 Desktop**。
命令行运行需要 **Node.js 24.9.0+**。

## 安装

在桌面端打开「插件」，选择安装现有插件，填入：

```text
@gooosie/dsh-usage-statistics
```

Web 端使用命令行安装：

```sh
dsh plugin --profile web add @gooosie/dsh-usage-statistics
```

安装后按提示重启对应的 DSH 实例。Desktop Profile 由桌面应用管理，需使用应用内插件管理器。
无需手动插入插件条目。

从源码本地安装时，先运行 `npm ci` 和 `npm run build`，再执行：

```sh
dsh plugin --profile web add 'link:<插件目录的绝对路径>'
```

## 用量与定价

- 读取当前 Profile 会话库已记录的模型请求，遵守 DSH 会话访问权限。
  每次重试单独计数，跳过分支继承的历史请求；日志缺失的字段显示 `—`。
- 总 Tokens 包含新增输入、缓存读取、缓存写入和输出；缓存命中率按已知输入用量加权。
  日期范围使用浏览器本地时区，DeepSeek 峰谷定价使用北京时间。
- 成本是根据已记录用量和单价计算的美元估算值，不等于供应商账单。
  用量或单价不足时不计价；订阅请求按同等 API 单价折算，不代表订阅实际扣费。
- 在「定价」添加或编辑美元／百万 Tokens 单价。供应商留空时应用到同名模型；
  供应商专属价格优先于通用价格，界面保存的价格覆盖 Profile 配置。
  恢复默认会删除手动覆盖；当前手动价也会用于重算历史成本。
- 手动价存储在 DSH 数据目录，显示偏好保存在浏览器。插件不上传用量遥测，
  也不向外部请求实时价格。

内置 GPT、Claude 和 Gemini 的标准短上下文价格来自固定版本的
[CC Switch 价目表](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801)。
不包含长上下文加价、特殊服务档位及非 Token 费用；内置价是随插件发布的快照。

[DeepSeek 定价](https://api-docs.deepseek.com/quick_start/pricing/) 按北京时间周一至周五
9–12 点和 14–18 点计高峰，法定假期除外；其他时间为闲时，按峰价的 50% 计算。
内置 [2026 年](https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html)
和 [2027 年](https://www.dxh.gov.cn/ZWGK/zc_zwgk/ZFWJ/TZGG/202611/t20261106_2875104.shtml)
假期，以及 2026 年 8 月 17 日、9 月 10 日生效的价目。
更早的 DeepSeek 请求默认不计价，可通过手动价格覆盖；后续年份的假期需要更新插件。
优先使用请求开始时间判断峰谷，缺失时使用记录时间。

高级用户也可以在 Profile 的 `cordis.patch.yml` 中覆盖已自动安装的条目。
以下配置更新现有条目：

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

桌面端通过「插件」移除该插件。Web 端执行：

```sh
dsh plugin --profile web remove @gooosie/dsh-usage-statistics
```

按提示重启 DSH。卸载保留手动价和浏览器偏好，不删除会话历史。

## 开发与许可

参见[贡献说明](https://github.com/gooosie/dsh-usage-statistics/blob/main/CONTRIBUTING.md)、
[安全说明](https://github.com/gooosie/dsh-usage-statistics/blob/main/SECURITY.md)、
[更新日志](https://github.com/gooosie/dsh-usage-statistics/blob/main/CHANGELOG.md)
和[发布检查表](https://github.com/gooosie/dsh-usage-statistics/blob/main/docs/RELEASING.md)。

概览、趋势图和请求日志的布局参考了
[CC Switch 用量统计](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.4-usage.md)。

[MIT](LICENSE) · [第三方许可与来源](THIRD_PARTY_NOTICES.md)
