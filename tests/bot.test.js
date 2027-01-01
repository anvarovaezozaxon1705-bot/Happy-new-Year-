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
  assert.deepEqual(a.map(b => b.web_app?.url).filter(Boolean), [...['newyear', 'world', 'online', 'cards', 'records'].map(g => `${S}/?go=${g}`), `${S}/`])
  assert.equal(answer(priv('/checkers'), S).reply_markup.inline_keyboard[0][0].web_app.url, `${S}/?go=checkers`)
})
test('бот: новогоднее поздравление по команде и по приглашению', () => {
  for (const t of ['/newyear', '/start newyear']) {
    const a = answer(priv(t), S); assert.match(a.text, /С Новым 2027 годом/)
    assert.deepEqual(a.reply_markup.inline_keyboard, [[{ text: 'Начать праздник 🎉', web_app: { url: `${S}/?go=newyear-menu` } }]])
  }
  assert.ok(JSON.stringify(answer(group('/newyear'), S)).includes('?start=newyear')); assert.match(answer(priv('/start'), S).text, /With friendS/)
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
test('бот: приглашение в комнату и открытка', () => {
  const url = a => a.reply_markup.inline_keyboard[0][0].web_app.url
  let a = answer(priv('/start room-ABC23-uno'), S); assert.match(a.text, /🌈 Уно/); assert.equal(url(a), `${S}/?go=room-ABC23`)
  a = answer(priv('/start room-ABC23-world'), S); assert.match(a.text, /: 🏙 Ташкент/)
  a = answer(priv('/start room-ABC23-constructor'), S); assert.match(a.text, /играть 🤝/)
  a = answer(priv('/start card-8THDUSV8RU8EW6E7SAPS'), S); assert.match(a.text, /открытка/); assert.equal(url(a), `${S}/?go=card-8THDUSV8RU8EW6E7SAPS`)
  assert.match(answer(priv('/start room-ab'), S).text, /With friendS/)
})
test('бот: обычные сообщения', () => {
  const t = (x, more) => answer({ ...priv(x), ...more }, S), b = a => a.reply_markup.inline_keyboard[0][0].web_app.url
  assert.match(t('Спасибо!').text, /Пожалуйста/); assert.match(t('привет').text, /^Привет/); assert.match(t('/abc').text, /Такой команды нет/)
  assert.equal(b(t('давай в уно')), `${S}/?go=uno`); assert.equal(b(t('ab2cd')), `${S}/?go=room-AB2CD`); assert.equal(b(t('как дела')), `${S}/`)
  assert.equal(b(t('нужно поесть')), `${S}/`); assert.ok(t(undefined, { sticker: {} })); assert.equal(t(undefined, { pinned_message: {} }), null)
})
