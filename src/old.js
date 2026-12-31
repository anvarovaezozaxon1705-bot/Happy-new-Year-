// Чего не хватает телефонам до 2022 года
const add = (o, k, f) => o[k] || Object.defineProperty(o, k, { value: f, writable: true, configurable: true })
add(Object, 'hasOwn', (o, k) => Object.prototype.hasOwnProperty.call(o, k))
for (const T of [Array, String]) add(T.prototype, 'at', function (i) { return this[i < 0 ? this.length + i : i] })
add(Array.prototype, 'findLast', function (f) { return this.slice().reverse().find(x => f(x)) })
add(globalThis, 'structuredClone', o => JSON.parse(JSON.stringify(o)))
