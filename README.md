# Automatio for Wox

[Automatio](https://automatio.ai) is an AI agent for automation, coding and research. This plugin gives it a task from the [Wox](https://www.woxlauncher.com) launcher on Windows, macOS and Linux, and shows the result there.

![The newest tasks and a result in Wox](docs/tasks.png)

中文：插件界面支持简体中文，说明见下方。欢迎在 issue 中指正译文。

## Use

| Type | Then |
| --- | --- |
| `aut compare the prices of three standing desks` | Enter starts the task. The agent works in the cloud, so you can close Wox. |
| `aut` | Your newest tasks. A finished one shows its result beside the list; Enter copies it. |
| `aut` and some words, **Search the web** | Lists the results. Enter opens a page. |
| `aut example.com/article` | Copies the main text of the page as Markdown. |

A task takes from ten seconds to many minutes. Nothing is sent while you type a task, only when you press Enter.

## Set up

1. In Wox, type `wpm install Automatio`.
2. Sign up at [automatio.ai](https://automatio.ai). It is free and starts with 1,000 credits, with no card.
3. Open [Integrations, API Keys](https://automatio.ai/integrations?tab=api-keys) and press **Generate Key**. Tick **Agent runs** for tasks and **Data tools** for searching and reading pages. **Max credits per job** limits what one task can spend.
4. Type `aut` in Wox and paste the key.

Tasks, searches and page reading use credits. When the free ones are used up, paid plans start at $18 a month ([pricing](https://automatio.ai/pricing)).

## Your data

- The plugin talks to one service, `https://automatio.ai`: your API key with the task, search or web address you chose. `aut` alone asks for the list of your tasks and their results.
- Automatio keeps your tasks and results in your account until you delete them: [privacy policy](https://automatio.ai/privacy), [terms](https://automatio.ai/terms-of-service).
- Wox keeps your key in the settings of the plugin. If you use Wox cloud sync, it syncs them.
- The plugin has no telemetry and no dependencies. Results are written by an AI and can be wrong: check them before you rely on them.

## Help

Write to [support@automatio.ai](mailto:support@automatio.ai) or open an issue here. The API is described at [automatio.ai/api-docs](https://automatio.ai/api-docs). Tests: `npm test`. On every push, GitHub Actions also opens the plugin in the real Wox. MIT license.

## 中文

[Automatio](https://automatio.ai) 是一个用于自动化、编程和研究的 AI 智能体。这个插件让你从 Wox 给它布置任务，并在 Wox 中查看结果。界面会跟随 Wox 的语言。

| 输入 | 结果 |
| --- | --- |
| `aut 比较三款升降桌的价格` | 按回车发起任务。智能体在云端工作，可以关闭 Wox。 |
| `aut` | 列出最近的任务。已完成的任务会在旁边显示结果，按回车复制。 |
| `aut` 加几个词，选择**搜索网页** | 列出搜索结果，按回车打开网页。 |
| `aut example.com/article` | 把网页正文复制为 Markdown。 |

**设置**

1. 在 Wox 中输入 `wpm install Automatio`。
2. 在 [automatio.ai](https://automatio.ai) 注册。注册免费，赠送 1,000 积分，无需绑定银行卡。
3. 打开 [Integrations, API Keys](https://automatio.ai/integrations?tab=api-keys)，点击 **Generate Key**。执行任务请勾选 **Agent runs**，搜索和读取网页请勾选 **Data tools**。**Max credits per job** 可以限制单个任务的花费。
4. 在 Wox 中输入 `aut` 并粘贴密钥。

任务、搜索和读取网页会消耗积分。免费积分用完后，付费方案每月 18 美元起（[价格](https://automatio.ai/pricing)）。插件只连接 `https://automatio.ai`。结果由 AI 生成，可能有误，请核对后再使用。
