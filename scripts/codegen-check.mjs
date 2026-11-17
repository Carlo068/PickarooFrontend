// Fails if the committed generated files differ from what codegen produces now.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = ['src/gql/gql.ts', 'src/gql/graphql.ts', 'src/gql/index.ts', 'src/gql/fragment-masking.ts']
const read = () => files.map((f) => readFileSync(resolve(root, f), 'utf8').replace(/\r\n/g, '\n'))

const before = read()
execSync('npm run codegen --silent', { cwd: root, stdio: 'inherit' })
const after = read()

if (before.some((content, i) => content !== after[i])) {
  console.error('codegen:check failed: generated files in src/gql are stale. Run "npm run codegen" and commit the result.')
  process.exit(1)
}
console.log('Generated files are up to date.')
