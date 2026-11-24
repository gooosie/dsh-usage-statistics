# dsh-usage-ledger（DSH 用量账本）

在 DeepSeek Harness 左侧「插件」下方打开「用量统计」。按日期、供应商和模型查看总成本、请求数、真实消耗 Tokens、缓存命中率与分时/分日趋势；点击任意 KPI 卡片即可切换趋势图指标，点击趋势柱体可下钻筛选明细。请求日志支持状态筛选、自定义显示列、展开查看成本分项与耗时或一键打开原会话。

## 安装

这是一个 DeepSeek Harness 社区插件，支持 DSH `0.2.2-rc.5` 的 Web 和 Desktop Profile。若通过命令行运行 DSH，需要 Node.js `24.9.0` 或更新版本。

从 npm 安装：

```powershell
dsh plugin --profile desktop add dsh-usage-ledger
```

本地开发链接安装（先在插件目录运行 `npm ci` 和 `npm run build`）：

```powershell
dsh plugin --profile desktop add 'link:<插件目录的绝对路径>'
```

Web 用 `--profile web`。重启对应的 DSH 实例以加载插件。

## 数据口径

- 通过当前 Profile 的 DSH 会话存储读取历史和已经记录的模型请求。默认使用当前 `DSH_HOME` 的共享会话库。每次尝试单独计数，跳过会话分支继承的请求。
- 总 Tokens 包含新增输入、缓存读取和写入，以及输出。缓存命中率按已知输入 Tokens 加权。日志未记录的字段显示为 `—`。

## 成本与定价

- 逐条按新增输入、输出、缓存读取和写入的单价估算。汇总显示参与计算的请求数，单价或用量不足的请求显示 `—`。
- 内置 GPT、Claude、Gemini 和 DeepSeek 常用模型。Codex 订阅请求按相同的 API 单价折算。OpenAI 等模型沿用 CC Switch 的基础标准价。 [CC Switch 价目表](https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801)
- DeepSeek 用请求开始时间判断峰谷，开始时间缺失时用记录时间。北京时间周一至周五 9–12 点和 14–18 点为高峰，周末和节假日全天为闲时。闲时按峰价的 50% 计算。包含 2026、2027 年假期及 2026 年 8 月 17 日、9 月 10 日生效的价目。DeepSeek 缓存写入使用缓存未命中输入价。 [DeepSeek 定价](https://api-docs.deepseek.com/quick_start/pricing/) · [2026 年放假安排](https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html) · [2027 年放假安排](https://www.dxh.gov.cn/ZWGK/zc_zwgk/ZFWJ/TZGG/202611/t20261106_2875104.shtml)
- 在「定价」可编辑和新增美元／百万 Tokens 单价，供应商留空时应用到同名模型。手动价保存在当前 DSH 数据目录，查询历史时也会用它重算成本。按供应商设置的价格优先于同模型的通用价格，手动编辑可恢复默认。
- 从改名前的本地 `dsh-usage-stats` 原型切换时，首次启动会导入旧版手动单价，并优先保留新版已保存的同项单价。

也可以通过插件配置 `pricing` 指定供应商和模型的单价。以下为示例。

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

```powershell
dsh plugin --profile desktop remove dsh-usage-ledger
```

Web 用 `--profile web`。卸载后重启对应的 DSH 实例。

## 致谢

用量统计页面的概览、趋势图和请求日志布局参考了 CC Switch 的用量仪表盘。[CC Switch 用量统计](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/zh/4-proxy/4.4-usage.md)

## 许可

[MIT](LICENSE) · [第三方许可与来源](THIRD_PARTY_NOTICES.md)
