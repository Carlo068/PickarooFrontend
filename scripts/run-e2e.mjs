import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const apiRoot = path.resolve(process.env.PICKAROO_API_DIR ?? path.join(projectRoot, '..', '..', '..', '..', 'code', 'Pickaroo', 'PickarooAPI'))
const integrationDir = path.join(apiRoot, 'test', 'integration')
const integrationModule = path.join(integrationDir, 'stack.js')
const port = Number(process.env.E2E_WEB_PORT ?? 5173)
const env = {
  ...process.env,
  IT_GATEWAY_PORT: process.env.IT_GATEWAY_PORT ?? '5100',
  IT_MONGOAPI_PORT: process.env.IT_MONGOAPI_PORT ?? '5101',
  IT_AUDITAPI_PORT: process.env.IT_AUDITAPI_PORT ?? '5103',
  IT_REDIS_DB: process.env.IT_REDIS_DB ?? '3',
}

if (!process.env.CI && (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_STAFF_PASSWORD || !process.env.SEED_DELIVERY_PASSWORD || !process.env.SEED_MANAGER_PASSWORD || !process.env.SEED_CUSTOMER_PASSWORD)) {
  console.log('E2E: usando contraseñas públicas de desarrollo del seed local. No usar estas cuentas fuera de pruebas.')
}

for (const required of ['docker-compose.yml', 'services/mongoAPI/src/index.js', 'gateway/index.js']) {
  const { access } = await import('node:fs/promises')
  try { await access(path.join(apiRoot, required)) } catch {
    throw new Error(`No se encontró ${required} bajo ${apiRoot}. Define PICKAROO_API_DIR con la ruta local de PickarooAPI.`)
  }
}

Object.assign(process.env, env)

const { loadConfig, unreachableService, busyPorts, isolationSnapshot, compareIsolation, cleanup, startStack } = await import(integrationModule)
const config = loadConfig()
const redactor = (await import(integrationModule)).redactor(config)
const log = message => console.log(`[e2e] ${redactor(message)}`)
const configForRun = { ...config }
let stack
let vite
let browser
let before
let exitCode = 1
let cleaned = false
let interrupted = false

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (interrupted) return
    interrupted = true
    exitCode = signal === 'SIGINT' ? 130 : 143
    browser?.kill(signal)
  })
}

function launch(command, args, options = {}) {
  const child = spawn(command, args, { cwd: options.cwd ?? projectRoot, env: options.env ?? env, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', data => process.stdout.write(data))
  child.stderr.on('data', data => process.stderr.write(data))
  return child
}

async function waitFor(check, label, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await check()) return
    await delay(500)
  }
  throw new Error(`Tiempo agotado esperando ${label}.`)
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(5000)])
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
}

try {
  const down = await unreachableService()
  if (down) {
    log(`levantando dependencia local ${down.name} desde el Compose de la API`)
    const compose = spawn('docker', ['compose', 'up', '-d', 'mongodb', 'rabbitmq', 'redis', 'neo4j', 'scylladb'], { cwd: apiRoot, env, stdio: 'inherit' })
    const code = await new Promise(resolve => compose.once('exit', code => resolve(code ?? 1)))
    if (code !== 0) throw new Error('No se pudieron levantar las dependencias Docker locales.')
    await waitFor(async () => !(await unreachableService()), 'bases de datos y servicios locales', 180_000)
  }

  const busy = await busyPorts(config)
  if (busy.length) throw new Error(`Puertos de API E2E ocupados (${busy.join(', ')}). Ajusta IT_GATEWAY_PORT, IT_MONGOAPI_PORT e IT_AUDITAPI_PORT.`)

  const leftovers = await cleanup(config)
  if (leftovers.mongo.users.length) log(`se limpiaron restos aislados de una corrida anterior (${leftovers.mongo.users.length} usuarios)`)
  before = await isolationSnapshot(config)

  stack = startStack(config, log)
  await stack.ready()
  process.env.IT_GATEWAY_URL = config.gatewayUrl
  process.env.IT_JTI_FILE = config.jtiFile
  env.IT_GATEWAY_URL = config.gatewayUrl
  env.IT_JTI_FILE = config.jtiFile
  const api = await import(pathToFileURL(path.join(integrationDir, 'client.js')).href)

  const customer = await api.session('CUSTOMER')
  const product = await api.newProduct({ name: `Producto E2E ${Date.now()}`, price: 17, stock: 18 })
  const order = await api.createOrder({ id: customer.user.id, token: customer.token }, { items: [{ productId: product.id, quantity: 1 }], mode: 'PICKUP' })
  const stockAfterOrder = await api.stockOf(product.id)
  const admin = await api.session('ADMIN')
  Object.assign(env, {
    E2E_ORDER_ID: order.id,
    E2E_ORDER_NUMBER: order.number,
    E2E_PRODUCT_ID: product.id,
    E2E_PRODUCT_NAME: product.name,
    E2E_PRODUCT_INITIAL_STOCK: String(stockAfterOrder),
    E2E_ADMIN_TOKEN: admin.token,
    E2E_TEST_GATEWAY_URL: config.gatewayUrl,
  })
  for (const role of ['ADMIN', 'MANAGER', 'STAFF', 'DELIVERY', 'CUSTOMER']) {
    const user = api.SEED_USERS[role]
    env[`E2E_${role}_EMAIL`] = user.email
    env[`E2E_${role}_PASSWORD`] = user.password
  }

  vite = launch(process.execPath, [path.join(projectRoot, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    env: { ...env, VITE_GRAPHQL_URL: config.gatewayUrl },
  })
  await waitFor(async () => {
    try { return (await fetch(`http://127.0.0.1:${port}`)).ok } catch { return false }
  }, 'servidor web local', 60_000)

  browser = launch(process.execPath, [path.join(projectRoot, 'node_modules/@playwright/test/cli.js'), 'test', '--config', 'playwright.config.ts', ...process.argv.slice(2)], {
    env: { ...env, E2E_BASE_URL: `http://127.0.0.1:${port}` },
  })
  exitCode = await new Promise(resolve => browser.once('exit', code => resolve(code ?? 1)))
} catch (error) {
  log(error.stack ?? error.message)
  exitCode = 1
} finally {
  await stopProcess(browser)
  await stopProcess(vite)
  if (stack) await stack.stop()
  if (before) {
    try {
      const removed = await cleanup(config)
      cleaned = true
      log(`limpieza aislada: base ${config.db}, Redis db ${config.redisDb}; ${removed.redisKeys} llaves removidas`)
    } catch (error) {
      log(`falló la limpieza de la base E2E aislada: ${error.message}`)
      exitCode = 1
    }
    try {
      const after = await isolationSnapshot(config)
      const problems = compareIsolation(before, after)
      if (problems.length) {
        log(`verificación de aislamiento fallida: ${problems.join('; ')}`)
        exitCode = 1
      } else {
        log('verificación de aislamiento correcta: pickaroodb y el gateway de desarrollo no cambiaron')
      }
    } catch (error) {
      log(`no se pudo verificar el aislamiento: ${error.message}`)
      exitCode = 1
    }
  }
  if (before && !cleaned) log('revisa la base aislada pickaroodb_it antes de repetir la prueba')
}

process.exitCode = exitCode
