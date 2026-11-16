// Copies the gateway contract from the sibling PickarooAPI repo into this repo.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = process.env.PICKAROO_SCHEMA_SOURCE ?? resolve(root, '..', 'PickarooAPI', 'schema', 'api.graphql')
const target = resolve(root, 'schema', 'api.graphql')

if (!existsSync(source)) {
  console.error(`schema:sync failed: source schema not found at\n  ${source}\nClone PickarooAPI next to this repo or set PICKAROO_SCHEMA_SOURCE to the api.graphql path.`)
  process.exit(1)
}

mkdirSync(dirname(target), { recursive: true })
copyFileSync(source, target)
console.log(`Copied ${source}\n    -> ${target}`)
