import assert from 'node:assert/strict'
import {
  CATEGORY_ORDER,
  CURATED_BUILDS,
  DEFAULT_SELECTION,
  FINISHES,
  PARTS,
  PARTS_BY_CATEGORY,
  PART_MAP,
} from '../src/data/catalog'
import {
  computeBuild,
  decodeCode,
  defaultState,
  encodeCode,
  getConflict,
  isOptionCompatible,
  normalizeSelection,
  randomBuildName,
  randomSelection,
} from '../src/lib/build'

let checks = 0
function ok(condition: unknown, message?: string): asserts condition {
  assert.ok(condition, message)
  checks += 1
}
function eq<T>(actual: T, expected: T, message?: string) {
  assert.deepEqual(actual, expected, message)
  checks += 1
}

// Catalogue integrity
eq(CATEGORY_ORDER.length, 11)
eq(PARTS.length, 45)
eq(FINISHES.length, 6)
for (const category of CATEGORY_ORDER) {
  if (category === 'finish') {
    eq(FINISHES.length, 6)
  } else {
    ok(PARTS_BY_CATEGORY[category].length >= 4, `${category} should have at least 4 options`)
  }
  for (const option of PARTS_BY_CATEGORY[category]) {
    ok(option.category === category, `${option.id} category mismatch`)
    ok(typeof option.name === 'string' && option.name.length > 0)
    ok(option.price >= 0 && option.weight >= 0)
  }
}

// Default build
const init = defaultState()
eq(encodeCode(init.selection), 'TK-00000000000-00')
const base = computeBuild(init.selection)
eq(base.price, 2130)
eq(base.weight, 1708)
eq(base.parts.length, 10)
eq(base.capacity, 120)
eq(getConflict(init.selection), null)

// Codec round-trips curated, random, and special finishes
const samples = [
  init.selection,
  ...CURATED_BUILDS.map((build) => build.selection),
  ...Array.from({ length: 100 }, () => randomSelection()),
  { ...DEFAULT_SELECTION, finish: 'fn-orange' },
  { ...DEFAULT_SELECTION, finish: 'fn-night' },
]
for (const selection of samples) {
  const code = encodeCode(selection)
  ok(/^TK-\d{11}-[0-9A-Z]{2}$/.test(code), `bad code format ${code}`)
  eq(decodeCode(code), selection)
  eq(getConflict(selection), null)
}
eq(decodeCode('TK-00000000000-01'), null)
eq(decodeCode('hello'), null)
eq(decodeCode('TK-99999999999-XX'), null)
ok(normalizeSelection(init.selection) !== null)
eq(normalizeSelection({ ...init.selection, finish: 'nope' }), null)

// Structure rule: barrel must clear handguard by at least 0.5 inch
ok(!isOptionCompatible('barrel', 'br-short105', init.selection).ok)
ok(!isOptionCompatible('barrel', 'br-light125', init.selection).ok)
ok(isOptionCompatible('barrel', 'br-heavy16', init.selection).ok)
ok(isOptionCompatible('handguard', 'hg-tide10', init.selection).ok)
ok(isOptionCompatible('handguard', 'hg-ridge14', init.selection).ok) // 14.5 - 14 = 0.5 is allowed
ok(!isOptionCompatible('handguard', 'hg-orbit13', { ...init.selection, handguard: 'hg-reef7', barrel: 'br-short105' }).ok)
ok(isOptionCompatible('barrel', 'br-std145', { ...init.selection, handguard: 'hg-tide10' }).ok)
ok(isOptionCompatible('barrel', 'br-short105', { ...init.selection, handguard: 'hg-reef7' }).ok)

// Finish upgrade is priced, all other selections still work
const orange = computeBuild({ ...init.selection, finish: 'fn-orange' })
eq(orange.price, 2229)
eq(orange.parts.length, 10)

// Random builds are always valid and rerolls feel fresh
let previous = init.selection
for (let i = 0; i < 250; i += 1) {
  const next = randomSelection(previous)
  eq(getConflict(next), null)
  ok(normalizeSelection(next) !== null)
  ok(PART_MAP[next.handguard] && PART_MAP[next.barrel])
  previous = next
}
ok(randomBuildName('潮汐巡航') !== '潮汐巡航')

// Curated builds are complete and valid
for (const curated of CURATED_BUILDS) {
  eq(getConflict(curated.selection), null, `${curated.name} conflict`)
  ok(Object.keys(curated.selection).length === 11)
  const computed = computeBuild(curated.selection)
  ok(computed.price > 0)
  ok(Object.values(computed.stats).every((score) => score >= 18 && score <= 98))
}

console.log(`logic tests passed: ${checks} checks`)
