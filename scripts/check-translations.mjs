import { readFile } from 'node:fs/promises'

const files = ['src/i18n/es.json', 'src/i18n/en.json']
const locales = await Promise.all(files.map(async (file) => {
  try {
    return [file, JSON.parse(await readFile(file, 'utf8'))]
  } catch (error) {
    console.error(`Could not read ${file}: ${error.message}`)
    process.exitCode = 1
    return [file, null]
  }
}))

if (locales.some(([, value]) => value === null)) process.exit(1)

function flatten(value, prefix = '') {
  if (typeof value === 'string') return new Map([[prefix, value]])
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Expected a translation string or object at "${prefix || '<root>'}"`)
  }
  return new Map(Object.entries(value).flatMap(([key, child]) =>
    [...flatten(child, prefix ? `${prefix}.${key}` : key)]))
}

const [esFile, esData] = locales[0]
const [enFile, enData] = locales[1]
let errors = 0
let esKeys
let enKeys

try {
  esKeys = flatten(esData)
  enKeys = flatten(enData)
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

for (const key of [...new Set([...esKeys.keys(), ...enKeys.keys()])].sort()) {
  const es = esKeys.get(key)
  const en = enKeys.get(key)
  if (es === undefined) {
    console.error(`${esFile} is missing "${key}"`)
    errors++
  }
  if (en === undefined) {
    console.error(`${enFile} is missing "${key}"`)
    errors++
  }
  if (typeof es === 'string' && !es.trim()) {
    console.error(`${esFile} has an empty value at "${key}"`)
    errors++
  }
  if (typeof en === 'string' && !en.trim()) {
    console.error(`${enFile} has an empty value at "${key}"`)
    errors++
  }
  if (typeof es === 'string' && typeof en === 'string') {
    const placeholders = (text) => [...text.matchAll(/{{\s*(-?\w+)/g)].map((match) => match[1]).sort()
    if (JSON.stringify(placeholders(es)) !== JSON.stringify(placeholders(en))) {
      console.error(`${key} has mismatched interpolation variables (es: ${placeholders(es).join(', ') || 'none'}; en: ${placeholders(en).join(', ') || 'none'})`)
      errors++
    }
  }
}

if (errors) {
  console.error(`Translation check failed with ${errors} issue(s).`)
  process.exit(1)
}

console.log(`Translation check passed: ${esKeys.size} matching Spanish/English keys.`)
