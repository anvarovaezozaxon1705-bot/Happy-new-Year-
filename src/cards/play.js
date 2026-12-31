// Игра внутри открытки: ключ хранится в открытке, рядом название и адрес экрана
export const PLAY = {
  newyear: ['Новогодний праздник', 'newyear-menu'], snowman: ['Слепи снеговика', 'newyear-snowman'], tree: ['Наряди ёлку', 'newyear-tree'], snowball: ['Снежная битва', 'newyear-snowball'], fortune: ['Предсказание на 2027', 'newyear-fortune'],
  world: ['Ташкент', 'world'], uno: ['Уно', 'uno'], durak: ['Дурак', 'durak'], monopoly: ['Монополия', 'monopoly'], tictac: ['Крестики-нолики', 'tictac'],
}
// Пока игру не выбрали, к Новому году прилагается праздник, к остальным открыткам ничего
export const playOf = d => { const k = d.play ?? (d.theme === 'newyear' ? 'newyear' : ''); return Object.hasOwn(PLAY, k) ? k : '' }
