const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

let server;
let Automatio;
let webAddress;
let seen = [];
let answers = {};
let log;
let language = 'en';
let plugin;
const ctx = {};

before(async () => {
	server = http.createServer((request, response) => {
		let body = '';
		request.on('data', (part) => (body += part));
		request.on('end', () => {
			seen.push({ method: request.method, url: request.url, key: request.headers.authorization, body: body && JSON.parse(body) });
			const [status, answer] = answers[request.url.split('?')[0]] ?? [404, { error: 'Not found' }];
			response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
		});
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	process.env.AUTOMATIO_API_URL = `http://127.0.0.1:${server.address().port}`;
	({ Automatio, webAddress } = require('../index.js'));
});
after(() => server.close());

beforeEach(async () => {
	seen = [];
	answers = {};
	log = { said: [], copied: [], queries: [] };
	plugin = new Automatio();
	await plugin.init(ctx, {
		API: {
			GetTranslation: async (_, key) => (key === 'i18n:language' ? language : key),
			GetSetting: async () => ' test-key ',
			ShowToastMsg: async (_, { Title, Message }) => log.said.push([Title, Message]),
			Copy: async (_, { text }) => log.copied.push(text),
			ChangeQuery: async (_, { QueryText }) => log.queries.push(QueryText),
		},
	});
});

const ask = (Search) => plugin.query(ctx, { Type: 'input', Search, TriggerKeyword: 'aut' });
const press = (result, index = 0) => result.Actions[index].Action(ctx, {});

test('typing sends nothing', async () => {
	const { Results } = await ask('compare desks');
	assert.deepEqual(Results.map(({ Title }) => Title), ['Run task: compare desks', 'Search the web: compare desks']);
	assert.equal((await ask('example.com/a')).Results.length, 3);
	assert.equal(seen.length, 0);
});

test('Enter starts a task, and pressing it twice starts it once', async () => {
	answers['/api/v1/agent'] = [202, { jobId: 'j1', status: 'running' }];
	const { Results } = await ask('compare desks');
	await press(Results[0]);
	await press(Results[0]);
	assert.equal(seen[0].key, 'Bearer test-key');
	assert.equal(seen[0].body.goal, 'compare desks');
	assert.equal(seen[0].body.idempotencyKey, seen[1].body.idempotencyKey);
	assert.deepEqual(log.queries[0], 'aut ');
});

test('the keyword alone lists the tasks with their results', async () => {
	answers['/api/v1/agent/jobs'] = [200, { jobs: [{ jobId: 'a', title: 'New', status: 'running' }, { jobId: 'b', title: 'Old', status: 'completed' }] }];
	answers['/api/v1/agent/b'] = [200, { jobId: 'b', status: 'completed', result: '# Answer' }];
	const { Results } = await ask('');
	assert.deepEqual(Results.map(({ Title, SubTitle }) => [Title, SubTitle]), [['New', 'Working'], ['Old', 'Done']]);
	assert.equal(Results[1].Preview.PreviewData, '# Answer');
	await press(Results[1]);
	assert.deepEqual(log.copied, ['# Answer']);
	await ask('');
	assert.equal(seen.filter(({ url }) => url === '/api/v1/agent/b').length, 1, 'a finished result is loaded once');
});

test('a search shows its results as rows', async () => {
	answers['/api/v1/tools/web_search'] = [200, { data: { results: [{ url: 'https://example.com', title: 'Example', description: 'A page' }] } }];
	await press((await ask('desks')).Results[1]);
	assert.deepEqual(log.queries, ['aut found: desks']);
	const { Results } = await ask('found: desks');
	assert.equal(Results[0].Title, 'Example');
	assert.equal((await ask('found: other')).EmptyState.Title, 'This search is over');
});

test('a page goes to the clipboard, and one that is too long says so', async () => {
	answers['/api/v1/tools/web_read_url'] = [200, { data: { title: 'Example', content: 'Text' } }];
	await press((await ask('example.com')).Results[0]);
	assert.deepEqual(log.copied, ['# Example\n\nhttps://example.com/\n\nText']);
	answers['/api/v1/tools/web_read_url'] = [200, { _storedFull: {}, preview: 'T' }];
	await press((await ask('example.com')).Results[0]);
	assert.match(log.said.at(-1)[1], /too long/);
});

test('a refusal says what to do', async () => {
	answers['/api/v1/agent'] = [402, { error: 'No credits left', remedy: { action: 'Add credits.' } }];
	await press((await ask('compare desks')).Results[0]);
	assert.deepEqual(log.said, [['Automatio could not do this', 'No credits left. Add credits.']]);
	answers['/api/v1/agent/jobs'] = [401, { error: 'Invalid API key' }];
	assert.equal((await ask('')).EmptyState.SubTitle, 'Invalid API key');
});

test('web addresses', () => {
	assert.equal(webAddress('example.com/a'), 'https://example.com/a');
	for (const typed of ['two words', 'word', 'file:///etc/passwd', '3.5', '']) assert.equal(webAddress(typed), undefined, typed);
});

test('the texts follow the language of Wox', async () => {
	try {
		language = 'zh';
		const { Results } = await ask('compare $& {0}');
		assert.deepEqual(Results.map(({ Title }) => Title), ['执行任务：compare $& {0}', '搜索网页：compare $& {0}']);
		assert.ok(Results.every(({ Actions }) => Actions[0].PreventHideAfterAction));
		answers['/api/v1/agent'] = [402, { error: 'No credits left' }];
		await press(Results[0]);
		assert.deepEqual(log.said, [['Automatio 未能完成此操作', 'No credits left']]);
		answers['/api/v1/agent/jobs'] = [200, { jobs: [{ jobId: 'j1', title: '', status: 'running' }] }];
		const [task] = (await ask('')).Results;
		assert.deepEqual([task.Title, task.SubTitle, task.Actions[0].Name], ['未命名任务', '进行中', '在 Automatio 中打开']);
	} finally {
		language = 'en';
	}
	assert.equal((await ask('tea')).Results[0].Title, 'Run task: tea');
});

test('both languages of plugin.json hold the same texts', () => {
	const { I18n } = require('../plugin.json');
	assert.deepEqual(Object.keys(I18n.zh_CN), Object.keys(I18n.en_US));
});
