// @ts-check
'use strict';

/** @typedef {import('@wox-launcher/wox-plugin').Context} Context */
/** @typedef {import('@wox-launcher/wox-plugin').PublicAPI} PublicAPI */
/** @typedef {import('@wox-launcher/wox-plugin').Query} Query */
/** @typedef {import('@wox-launcher/wox-plugin').Result} Result */
/** @typedef {import('@wox-launcher/wox-plugin').ResultAction} ResultAction */
/** @typedef {{ jobId: string, status: string, title?: string, result?: string | null, resultWithheld?: string }} Job */
/** @typedef {{ url: string, title?: string, description?: string }} Hit */

const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');

const SITE = 'https://automatio.ai';
/** The setting exists for the tests, which run against a stand-in on the same computer. */
const API = process.env.AUTOMATIO_API_URL || SITE;
const TIMEOUT_MS = 90_000;
/** Wox gives a query five seconds. */
const LIST_TIMEOUT_MS = 4_000;
const SHOWN_TASKS = 12;
const SEARCH_RESULTS = 'found:';

const STATUS = {
	running: 'Working',
	awaiting_input: 'Needs an answer from you',
	completed: 'Done',
	failed: 'Failed',
	cancelled: 'Stopped',
};

/** The English text is the key. Wox translates only what plugin.json holds; these texts are made while it runs. @type {Record<string, string>} */
const CHINESE = {
	Working: '进行中',
	'Needs an answer from you': '需要你的回答',
	Done: '已完成',
	Failed: '失败',
	Stopped: '已停止',
	'Automatio took too long to answer. Try again.': 'Automatio 响应超时，请重试。',
	'Could not reach Automatio. Check your internet connection.': '无法连接 Automatio，请检查网络。',
	'Automatio answered with status {0}.': 'Automatio 返回状态码 {0}。',
	'This page is too long to be handed over whole. Start a task about it instead.': '网页太长，无法完整取回。可以改为就它发起一个任务。',
	'Automatio returned no data.': 'Automatio 没有返回数据。',
	'This address was not opened.': '没有打开这个网址。',
	'Run task: {0}': '执行任务：{0}',
	'The agent works in the cloud. Its result shows here.': '智能体在云端工作，结果会显示在这里。',
	'Run task': '执行任务',
	'Automatio is working on it': 'Automatio 正在处理',
	'Search the web: {0}': '搜索网页：{0}',
	'The results show here': '结果会显示在这里',
	'Search the web': '搜索网页',
	'Copy page as Markdown: {0}': '复制网页为 Markdown：{0}',
	'Puts the main text of the page on the clipboard': '把网页正文放到剪贴板',
	'Copy page as Markdown': '复制网页为 Markdown',
	'The page is on your clipboard': '网页已复制到剪贴板',
	'This search is over': '这次搜索已失效',
	'Type aut and your words again': '请重新输入 aut 和搜索词',
	'Nothing found': '没有找到结果',
	'Try other words': '换个词试试',
	'Open page': '打开网页',
	'Copy address': '复制网址',
	'Your tasks could not be loaded': '无法加载你的任务',
	'Type a task, a question or a web address': '输入任务、问题或网址',
	'Example: aut compare the prices of three standing desks': '例如：aut 比较三款升降桌的价格',
	'Open in Automatio': '在 Automatio 中打开',
	'Copy result': '复制结果',
	'Untitled task': '未命名任务',
	'Automatio could not do this': 'Automatio 未能完成此操作',
};
let isChinese = false;
/** The text in the language of Wox, with `{0}` replaced by `value`. */
const t = (/** @type {string} */ text, /** @type {string | number} */ value = '') => ((isChinese && CHINESE[text]) || text).replace('{0}', () => String(value));

/** From the action icons of Wox. */
const ICONS = {
	execute: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--wox-theme-icon-color)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5h5.5L9 22l10-13h-6z"/></svg>',
	copy: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--wox-theme-icon-color)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
	open: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--wox-theme-icon-color)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5M19 5l-9 9"/><path d="M13 7H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-7"/></svg>',
	search: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--wox-theme-icon-color)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
};
/** @param {keyof typeof ICONS} name @returns {import('@wox-launcher/wox-plugin').WoxImage} */
const icon = (name) => ({ ImageType: 'svg', ImageData: ICONS[name] });
/** @type {import('@wox-launcher/wox-plugin').WoxImage} */
const LOGO = { ImageType: 'relative', ImageData: 'images/app.svg' };

/** One request to Automatio. The text of an error is meant for the user. */
async function call(/** @type {string} */ key, /** @type {string} */ path, /** @type {object | undefined} */ body = undefined, timeout = TIMEOUT_MS) {
	let response;
	let answer;
	try {
		response = await fetch(API + path, {
			method: body ? 'POST' : 'GET',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': 'automatio-wox/1.1.0' },
			body: body && JSON.stringify(body),
			signal: AbortSignal.timeout(timeout),
		});
		answer = await response.json().catch(() => undefined);
	} catch (error) {
		const isSlow = error instanceof Error && error.name === 'TimeoutError';
		throw new Error(t(isSlow ? 'Automatio took too long to answer. Try again.' : 'Could not reach Automatio. Check your internet connection.'));
	}
	if (response.ok && answer) return answer;
	const said = typeof answer?.error === 'string' ? answer.error : t('Automatio answered with status {0}.', response.status);
	const action = answer?.remedy?.action;
	throw new Error(typeof action === 'string' ? `${said.replace(/[.!]?$/, '.')} ${action}` : said);
}

async function tool(/** @type {string} */ key, /** @type {string} */ name, /** @type {object} */ input) {
	const answer = await call(key, `/api/v1/tools/${name}`, input);
	if (answer._storedFull) throw new Error(t('This page is too long to be handed over whole. Start a task about it instead.'));
	if (!answer.data) throw new Error(answer.error ?? t('Automatio returned no data.'));
	return answer.data;
}

/** A full web address from what was typed, or undefined when it is not one. */
function webAddress(/** @type {string} */ typed) {
	if (!typed || /\s/.test(typed)) return undefined;
	try {
		const url = new URL(typed.includes('://') ? typed : `https://${typed}`);
		return /^https?:$/.test(url.protocol) && /\.[a-z][a-z\d-]+$/i.test(url.hostname) ? url.href : undefined;
	} catch {
		return undefined;
	}
}

/** Opens a web page, and nothing else that the system could open. */
async function openPage(/** @type {string} */ address) {
	if (!/^https?:\/\//i.test(address)) throw new Error(t('This address was not opened.'));
	/** @type {[string, string[]]} */
	const [command, first] =
		process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler']] : process.platform === 'darwin' ? ['open', []] : ['xdg-open', []];
	await new Promise((resolve, reject) => {
		execFile(command, [...first, address], { windowsHide: true }, (error) => (error ? reject(error) : resolve(undefined)));
	});
}

const chatUrl = (/** @type {string} */ jobId) => `${SITE}/chat/${encodeURIComponent(jobId)}`;

class Automatio {
	/** @type {PublicAPI} */
	wox = /** @type {any} */ (undefined);
	/** Results of finished tasks, which no longer change. @type {Map<string, Job>} */
	done = new Map();
	/** The last searches, for the rows that Wox asks for after Enter. @type {Map<string, Hit[]>} */
	searches = new Map();

	/** @param {Context} _ctx @param {import('@wox-launcher/wox-plugin').PluginInitParams} params */
	async init(_ctx, params) {
		this.wox = params.API;
	}

	/** Typing alone sends nothing; only Enter does. The keyword alone lists the newest tasks. */
	async query(/** @type {Context} */ ctx, /** @type {Query} */ query) {
		if (query.Type !== 'input') return { Results: [] };
		isChinese = (await this.wox.GetTranslation(ctx, 'i18n:language')) === 'zh';
		const typed = query.Search.trim();
		if (typed.startsWith(SEARCH_RESULTS)) return this.found(typed.slice(SEARCH_RESULTS.length).trim());
		return typed ? { Results: this.choices(query, typed) } : this.tasks(ctx);
	}

	/** @returns {Result[]} */
	choices(/** @type {Query} */ query, /** @type {string} */ typed) {
		// One id for these rows: pressing Enter twice starts one task.
		const requestId = randomUUID();
		const url = webAddress(typed);
		const rows = [
			this.row(t('Run task: {0}', typed), t('The agent works in the cloud. Its result shows here.'), 100, [
				this.action('Run task', 'execute', async (ctx, key) => {
					await call(key, '/api/v1/agent', { goal: typed, idempotencyKey: requestId });
					await this.say(ctx, t('Automatio is working on it'), typed);
					await this.wox.ChangeQuery(ctx, { QueryType: 'input', QueryText: `${query.TriggerKeyword} ` });
				}),
			]),
			this.row(t('Search the web: {0}', typed), t('The results show here'), 50, [
				this.action('Search the web', 'search', async (ctx, key) => {
					const { results } = await tool(key, 'web_search', { query: typed });
					this.searches.set(typed, results ?? []);
					await this.wox.ChangeQuery(ctx, { QueryType: 'input', QueryText: `${query.TriggerKeyword} ${SEARCH_RESULTS} ${typed}` });
				}),
			]),
		];
		if (url) {
			rows.unshift(
				this.row(t('Copy page as Markdown: {0}', url), t('Puts the main text of the page on the clipboard'), 200, [
					this.action('Copy page as Markdown', 'copy', async (ctx, key) => {
						const page = await tool(key, 'web_read_url', { url });
						const text = `# ${page.title || url}\n\n${url}\n\n${page.content ?? ''}`.trim();
						await this.wox.Copy(ctx, { type: 'text', text });
						await this.say(ctx, t('The page is on your clipboard'), page.title || url);
					}),
				]),
			);
		}
		return rows;
	}

	found(/** @type {string} */ words) {
		const hits = this.searches.get(words);
		if (!hits) return { Results: [], EmptyState: { Title: t('This search is over'), SubTitle: t('Type aut and your words again') } };
		if (!hits.length) return { Results: [], EmptyState: { Title: t('Nothing found'), SubTitle: t('Try other words') } };
		return {
			Results: hits.map(({ url, title, description }, index) => ({
				...this.row(title || url, description || url, 100 - index, [
					this.action('Open page', 'open', () => openPage(url)),
					this.action('Copy address', 'copy', (ctx) => this.wox.Copy(ctx, { type: 'text', text: url })),
				]),
				Payloads: [{ Type: /** @type {const} */ ('url'), URL: url, Title: title || url }],
			})),
		};
	}

	async tasks(/** @type {Context} */ ctx) {
		const key = await this.key(ctx);
		/** @type {Job[]} */
		let jobs;
		try {
			jobs = (await call(key, `/api/v1/agent/jobs?limit=${SHOWN_TASKS}`, undefined, LIST_TIMEOUT_MS)).jobs ?? [];
		} catch (error) {
			return { Results: [], EmptyState: { Title: t('Your tasks could not be loaded'), SubTitle: messageOf(error) } };
		}
		if (!jobs.length) return { Results: [], EmptyState: { Title: t('Type a task, a question or a web address'), SubTitle: t('Example: aut compare the prices of three standing desks') } };
		await Promise.all(
			jobs
				.filter(({ jobId, status }) => status !== 'running' && !this.done.has(jobId))
				.map(async ({ jobId }) => {
					// A result that does not come in time is loaded the next time; the row shows without it.
					const job = await call(key, `/api/v1/agent/${encodeURIComponent(jobId)}`, undefined, LIST_TIMEOUT_MS / 2).catch(() => undefined);
					if (job) this.done.set(jobId, job);
				}),
		);
		return { Results: jobs.map((job, index) => this.task(job, 100 - index)), Layout: { ResultPreviewWidthRatio: 0.45 } };
	}

	/** @returns {Result} */
	task(/** @type {Job} */ { jobId, status, title }, /** @type {number} */ score) {
		const result = this.done.get(jobId)?.result;
		const open = this.action('Open in Automatio', 'open', () => openPage(chatUrl(jobId)));
		const copy = this.action('Copy result', 'copy', (ctx) => this.wox.Copy(ctx, { type: 'text', text: result ?? '' }));
		return {
			...this.row(title || t('Untitled task'), t(STATUS[/** @type {keyof typeof STATUS} */ (status)] ?? status), score, result ? [copy, open] : [open]),
			...(result ? { Preview: { PreviewType: /** @type {const} */ ('markdown'), PreviewData: result, PreviewProperties: {} } } : {}),
		};
	}

	/** @returns {Result} */
	row(/** @type {string} */ title, /** @type {string} */ subTitle, /** @type {number} */ score, /** @type {ResultAction[]} */ actions) {
		return { Title: title, SubTitle: subTitle, Icon: LOGO, Score: score, Actions: actions.map((action, index) => ({ ...action, IsDefault: index === 0 })) };
	}

	/** An action whose error is told to the user. @returns {ResultAction} */
	action(/** @type {string} */ name, /** @type {keyof typeof ICONS} */ image, /** @type {(ctx: Context, key: string) => Promise<unknown>} */ run) {
		return {
			Name: t(name),
			Icon: icon(image),
			PreventHideAfterAction: name === 'Run task' || name === 'Search the web',
			Action: async (ctx) => {
				try {
					await run(ctx, await this.key(ctx));
				} catch (error) {
					await this.say(ctx, t('Automatio could not do this'), messageOf(error));
				}
			},
		};
	}

	async key(/** @type {Context} */ ctx) {
		return (await this.wox.GetSetting(ctx, 'api_key')).trim();
	}

	say(/** @type {Context} */ ctx, /** @type {string} */ title, /** @type {string} */ text) {
		return this.wox.ShowToastMsg(ctx, { Title: title, Message: text.length > 200 ? `${text.slice(0, 199)}…` : text });
	}
}

const messageOf = (/** @type {unknown} */ error) => (error instanceof Error ? error.message : String(error));

module.exports = { plugin: new Automatio(), Automatio, webAddress };
