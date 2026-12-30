# Automatio for Wox

[Automatio](https://automatio.ai) is an AI agent for automation, coding and research. This plugin gives it a task from the [Wox](https://www.woxlauncher.com) launcher on Windows, macOS and Linux, and shows the result there.

![The newest tasks and a result in Wox](docs/tasks.png)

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
