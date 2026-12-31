import test from 'node:test'
import assert from 'node:assert/strict'
import worker, { answer } from '../bot/worker.js'

const S = 'https://site.test', env = { BOT_TOKEN: 'test' }
const priv = text => ({ chat: { id: 1, type: 'private' }, text }), group = text => ({ chat: { id: -1, type: 'group' }, text })
function telegram(username = 'With_friendS_games_bot') {
  const calls = []
  globalThis.fetch = async (u, o) => { const method = u.split('/').at(-1); calls.push([method, JSON.parse(o.body)]); return Response.json({ ok: true, result: { username } }) }
  return calls
}

test('бот: в личке кнопки открывают игры', () => {
  const a = answer(priv('/start'), S).reply_markup.inline_keyboard.flat()
  assert.deepEqual(a.map(b => b.web_app?.url).filter(Boolean), ['world', 'online', 'cards', 'durak', 'uno', 'monopoly', 'mafia', 'ships', 'tictac', 'checkers', 'predictions'].map(g => `${S}/?go=${g}`))
  assert.equal(answer(priv('/checkers'), S).reply_markup.inline_keyboard[0][0].web_app.url, `${S}/?go=checkers`)
})
test('бот: в группе молчит на чужое и не шлёт web_app', () => {
  assert.equal(answer(group('привет'), S), null)
  assert.equal(answer(group('/start@other_bot'), S), null)
  assert.ok(!JSON.stringify(answer(group('/start@With_friendS_games_bot'), S)).includes('web_app'))
})
test('бот: подключение и защита от чужих запросов', async () => {
  let calls = telegram()
  assert.equal((await worker.fetch(new Request(`${S}/bot/setup`), {})).status, 503)
  assert.equal((await worker.fetch(new Request(`${S}/bot/setup`), env)).status, 200)
  const hook = calls.find(c => c[0] === 'setWebhook')[1]
  assert.equal(hook.url, `${S}/bot/hook`)
  const post = secret => worker.fetch(new Request(`${S}/bot/hook`, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': secret }, body: JSON.stringify({ message: priv('/start') }) }), env)
  calls = telegram()
  assert.equal((await post('чужой'.length + '')).status, 403); assert.equal(calls.length, 0)
  assert.equal((await post(hook.secret_token)).status, 200); assert.equal(calls[0][0], 'sendMessage')
  calls = telegram('another_bot')
  assert.equal((await worker.fetch(new Request(`${S}/bot/setup`), env)).status, 409); assert.equal(calls.length, 1)
})
