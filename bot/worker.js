// Telegram-бот With friendS. Сайт с играми отдаётся как статика, сюда доходит только /bot/*.
// Ключ бота лежит в секрете Cloudflare BOT_TOKEN, в коде и репозитории его нет.
const BOT = 'With_friendS_games_bot'
const SHARE = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${BOT}`)}&text=${encodeURIComponent('Заходи играть вместе: Ташкент в 3D, карты, монополия, уно и мафия')}`
const HELLO = 'Привет! Это <b>With friendS</b> 🤝💚 Игры для своих.\n\n🏙 <b>Ташкент</b>: гуляй по настоящему городу в 3D, води машину, работай\n👥 <b>По сети</b>: играйте с разных телефонов\n💌 <b>Поздравления</b>: открытка с голосом или видео\n🃏 <b>Дурак</b> и 🌈 <b>Уно</b>: с компьютером или с друзьями\n🏠 <b>Монополия</b>: скупи весь Ташкент\n🕵️ <b>Мафия</b>: для компании от 5 человек\n🚢 <b>Морской бой</b>, ❌ <b>крестики-нолики</b>, ⚫️ <b>шашки</b>\n🔮 <b>Прогнозы</b>: что ждёт в 2027 году\n\nВыбирай, во что играем:'
const COMMANDS = [['newyear', 'Новогодний праздник 2027'], ['tashkent', 'Открыть Ташкент'], ['online', 'Играть по сети'], ['cards', 'Поздравить друга'], ['durak', 'Карты: дурак'], ['uno', 'Уно'], ['monopoly', 'Монополия по Ташкенту'], ['mafia', 'Мафия для компании'], ['ships', 'Морской бой'], ['tictac', 'Крестики-нолики'], ['checkers', 'Сыграть в шашки'], ['predictions', 'Прогнозы на 2027'], ['invite', 'Позвать друзей'], ['help', 'Как играть']]
const HELP = 'В Ташкенте: джойстик слева, жёлтая кнопка справа. Жёлтая стрелка ведёт к заданию, а если нажать на мини-карту, можно вызвать такси. Работа и гараж — в телефоне.\n\nС друзьями можно играть по сети: создай комнату и отправь ссылку. Или на одном телефоне, передавая его по кругу.\n\nПрогресс сохраняется на твоём телефоне.'
const GAMES = { tashkent: ['🏙 Играть: Ташкент', 'world'], online: ['👥 Играть по сети', 'online'], cards: ['💌 Поздравить', 'cards'], durak: ['🃏 Дурак', 'durak'], uno: ['🌈 Уно', 'uno'], monopoly: ['🏠 Монополия', 'monopoly'], mafia: ['🕵️ Мафия', 'mafia'], ships: ['🚢 Морской бой', 'ships'], tictac: ['❌ Крестики-нолики', 'tictac'], checkers: ['⚫️ Шашки', 'checkers'], predictions: ['🔮 Прогнозы', 'predictions'] }

const PARTY = '🎄 <b>С Новым 2027 годом!</b>\n\nПусть новый год принесёт больше радости, приятных неожиданностей, интересных знакомств, больших достижений и поводов улыбаться.\n\nЖелаем, чтобы мечты становились планами, а планы — реальностью!\n\nА теперь предлагаем немного развлечься. Добро пожаловать на нашу новогоднюю вечеринку! ☃️'

async function api(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return r.json()
}
// Подпись, по которой узнаём, что запрос пришёл от Telegram
async function sign(token) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`with-friends:${token}`))
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const play = (site, k) => [{ text: GAMES[k][0], web_app: { url: `${site}/?go=${GAMES[k][1]}` } }]

export function answer(msg, site) {
  const chat_id = msg.chat.id, cmd = /^\/(\w+)(?:@(\w+))?/.exec(msg.text || '')
  // В группе отвечаем только на свои команды. Игры там Telegram открывать не даёт, поэтому зовём в личку.
  if (msg.chat.type !== 'private') {
    if (!cmd || (cmd[2] && cmd[2].toLowerCase() !== BOT.toLowerCase())) return null
    const party = cmd[1] === 'newyear'
    if (!cmd[2] && !GAMES[cmd[1]] && !party && cmd[1] !== 'invite') return null
    return { chat_id, text: party ? 'С Новым 2027 годом! Жмите кнопку, праздник уже идёт 🎄' : 'Кто играет? Жмите кнопку 🤝💚', reply_markup: { inline_keyboard: [[{ text: '🎮 Открыть With friendS', url: `https://t.me/${BOT}?start=${party ? 'newyear' : 'group'}` }]] } }
  }
  const name = cmd?.[1], open = (text, label, go) => ({ chat_id, text, reply_markup: { inline_keyboard: [[{ text: label, web_app: { url: `${site}/?go=${go}` } }]] } })
  // Приглашения: «/start room-КОД-игра» и «/start card-КЛЮЧ»
  const to = /^\/start(?:@\w+)? (?:room-([A-Z2-9]{5})(?:-([a-z]+))?|card-([A-Z2-9]{20}))$/.exec(msg.text || '')
  if (to?.[3]) return open('Тебе открытка 💌\nНажми, чтобы открыть конверт.', '💌 Открыть', `card-${to[3]}`)
  if (to) { const g = Object.values(GAMES).find(x => x[1] === to[2])?.[0].replace('Играть: ', ''); return open(`Тебя зовут играть${g ? `: ${g}` : ''} 🤝💚\nКомната ${to[1]}. Нажми кнопку, друзья уже ждут.`, '🎮 Войти в комнату', `room-${to[1]}`) }
  // Ссылка из приглашения приходит как «/start newyear». Поздравление уже в сообщении, поэтому кнопка ведёт сразу к играм
  if (name === 'newyear' || /^\/start(?:@\w+)? newyear$/.test(msg.text)) return { chat_id, parse_mode: 'HTML', text: PARTY, reply_markup: { inline_keyboard: [[{ text: 'Начать праздник 🎉', web_app: { url: `${site}/?go=newyear-menu` } }]] } }
  if (GAMES[name]) return { chat_id, text: 'Поехали!', reply_markup: { inline_keyboard: [play(site, name)] } }
  if (name === 'invite') return { chat_id, text: 'Кого зовём?', reply_markup: { inline_keyboard: [[{ text: '💚 Отправить другу', url: SHARE }]] } }
  return {
    chat_id, parse_mode: 'HTML', text: name === 'help' ? HELP : HELLO,
    reply_markup: { inline_keyboard: [[{ text: '🎄 Новый год 2027', web_app: { url: `${site}/?go=newyear` } }], play(site, 'tashkent'), ...[['online', 'cards'], ['durak', 'uno'], ['monopoly', 'mafia'], ['ships', 'tictac'], ['checkers', 'predictions']].map(r => r.flatMap(k => play(site, k))), [{ text: '💚 Позвать друзей', url: SHARE }]] },
  }
}

export default {
  async fetch(req, env) {
    const { pathname, origin } = new URL(req.url)
    const say = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })
    if (pathname === '/bot/hook' && req.method === 'POST') {
      if (!env.BOT_TOKEN || req.headers.get('x-telegram-bot-api-secret-token') !== await sign(env.BOT_TOKEN)) return say('Нет доступа', 403)
      const { message } = await req.json().catch(() => ({}))
      const reply = message?.chat && answer(message, origin)
      if (reply) { const r = await api(env, 'sendMessage', reply); if (!r.ok) console.error('sendMessage', r.error_code, r.description) }
      return say('ok')
    }
    // Подключение: открыть один раз после добавления ключа. Повторять безопасно.
    if (pathname === '/bot/setup') {
      if (!env.BOT_TOKEN) return say('Ключ бота ещё не добавлен. Добавь секрет BOT_TOKEN в настройках Cloudflare и открой эту страницу снова.', 503)
      const me = await api(env, 'getMe', {})
      if (!me.ok) return say('Telegram не принял ключ. Проверь, что BOT_TOKEN скопирован целиком.', 502)
      if (me.result.username !== BOT) return say('Этот ключ от другого бота. Ничего не изменено.', 409)
      const all = await Promise.all([
        api(env, 'setWebhook', { url: `${origin}/bot/hook`, secret_token: await sign(env.BOT_TOKEN), allowed_updates: ['message'] }),
        api(env, 'setMyCommands', { commands: COMMANDS.map(([command, description]) => ({ command, description })) }),
        api(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Играть', web_app: { url: `${origin}/` } } }),
        api(env, 'setMyDescription', { description: 'Игры для своих 🤝💚 Ташкент в 3D, карты, уно, мафия, морской бой и другие. Нажми «Старт».' }),
      ])
      const bad = all.find(r => !r.ok)
      return bad ? say(`Telegram ответил ошибкой: ${bad.description}`, 502) : say('Готово! Бот работает: открой Telegram и нажми «Старт».')
    }
    return say('Не найдено', 404)
  },
}
