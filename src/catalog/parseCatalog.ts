type JsonObject = Record<string, unknown>

function requireValue(ok: unknown, path: string, message: string): asserts ok {
  if (!ok) throw new Error(`${path}: ${message}`)
}

function record(value: unknown, path: string, fields: readonly string[]): JsonObject {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), path, '需要对象')
  for (const key of fields) requireValue(Object.hasOwn(value, key), path + '.' + key, '缺少字段')
  for (const key of Object.keys(value)) requireValue(fields.includes(key), path + '.' + key, '未知字段')
  return value as JsonObject
}

function list(value: unknown, path: string, length: number): unknown[] {
  requireValue(Array.isArray(value) && value.length === length, path, `需要 ${length} 项`)
  return Array.from(value)
}

function integer(value: unknown, path: string, minimum = 1): number {
  requireValue(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum,
    path,
    `需要不小于 ${minimum} 的安全整数`,
  )
  return value
}

function vector(value: unknown, path: string, size: number, min = 1) {
  return Object.freeze(
    list(value, path, size).map((item, i) => integer(item, path + '[' + i + ']', min)),
  )
}

function total(numbers: readonly number[]) {
  return numbers.reduce((a, b) => a + b, 0)
}

function dimensions(value: unknown, path: string) {
  const pair = list(value, path, 2)
  return Object.freeze([integer(pair[0], path + '[0]'), integer(pair[1], path + '[1]')] as const)
}

// Only the first-stage configuration slice. No coercion or partial fallback.
export function parseCatalog(input: unknown) {
  const root = record(input, 'garden', [
    'schemaVersion',
    'rulesVersion',
    'view',
    'map',
    'enemies',
    'waves',
    'boss',
    'preparation',
  ])
  requireValue(root.schemaVersion === 2, 'schemaVersion', '未知结构版本')
  requireValue(
    typeof root.rulesVersion === 'string' && /^garden-[1-9]\d*$/.test(root.rulesVersion),
    'rulesVersion',
    '缺少有效的庭园规则版本',
  )
  const view = dimensions(root.view, 'view')
  const map = dimensions(root.map, 'map')
  requireValue(map[0] >= view[0] && map[1] >= view[1], 'map', '地图小于逻辑视野')

  const ids = new Set<string>()
  const enemies = list(root.enemies, 'enemies', 8).map((value, i) => {
    const key = `enemies[${i}]`
    const e = record(value, key, ['id', 'hp', 'speed'])
    requireValue(
      typeof e.id === 'string' && /^[a-z][a-z0-9-]*$/.test(e.id) && !ids.has(e.id),
      key + '.id',
      '标识重复或格式错误',
    )
    ids.add(e.id)
    return Object.freeze({
      id: e.id,
      hp: integer(e.hp, key + '.hp'),
      speed: integer(e.speed, key + '.speed'),
    })
  })
  const waves = list(root.waves, 'waves', 9).map((value, i) => {
    const key = `waves[${i}]`
    const wave = record(value, key, ['spawn', 'peaks', 'duration', 'coinDrops', 'chests'])
    const counts = record(wave.spawn, key + '.spawn', [...ids])
    const spawn = Object.fromEntries(
      [...ids].map((id) => [id, integer(counts[id], key + '.spawn.' + id, 0)] as const),
    )
    const peaks = vector(wave.peaks, key + '.peaks', 4)
    requireValue(
      Number.isSafeInteger(total(peaks)) && total(peaks) === total(Object.values(spawn)),
      key,
      '四段名额与各类投放总数不符',
    )
    const duration = integer(wave.duration, key + '.duration')
    const coinDrops = integer(wave.coinDrops, key + '.coinDrops')
    const chests = integer(wave.chests, key + '.chests')
    const population = total(peaks)
    requireValue(coinDrops <= population, key + '.coinDrops', '掉币数不能超过怪物数量')
    requireValue(chests <= 2, key + '.chests', '自然宝箱每波最多两次')
    return Object.freeze({ spawn: Object.freeze(spawn), peaks, duration, coinDrops, chests, population })
  })
  const boss = record(root.boss, 'boss', ['hp', 'speed', 'summonSeconds'])
  const prep = record(root.preparation, 'preparation', [
    'firstCost',
    'costStep',
    'goldChance',
    'capacity',
    'prices',
  ])
  requireValue(Number(prep.goldChance) <= 100, 'preparation.goldChance', '概率不能超过 100')
  const prices = vector(prep.prices, 'preparation.prices', 4)
  requireValue(
    prices.every((p, i) => p > (prices[i - 1] ?? 0)),
    'preparation.prices',
    '价格须严格递增',
  )
  return Object.freeze({
    schemaVersion: root.schemaVersion,
    rulesVersion: root.rulesVersion,
    view,
    map,
    enemies: Object.freeze(enemies),
    waves: Object.freeze(waves),
    boss: Object.freeze({
      hp: integer(boss.hp, 'boss.hp'),
      speed: integer(boss.speed, 'boss.speed'),
      summonSeconds: integer(boss.summonSeconds, 'boss.summonSeconds'),
    }),
    preparation: Object.freeze({
      firstCost: integer(prep.firstCost, 'preparation.firstCost'),
      costStep: integer(prep.costStep, 'preparation.costStep'),
      goldChance: integer(prep.goldChance, 'preparation.goldChance'),
      capacity: integer(prep.capacity, 'preparation.capacity'),
      prices,
    }),
  })
}

export type Catalog = ReturnType<typeof parseCatalog>
