import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  ANDROID_PACKAGE_NAME,
  APP_LINK_RELATION,
  createAssetLinks,
  parseCertificateFingerprints,
  writeAssetLinks,
} from './generate-assetlinks.mjs'

const FINGERPRINT = '00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF'

test('parses and deduplicates release certificate fingerprints', () => {
  assert.deepEqual(
    parseCertificateFingerprints(` ${FINGERPRINT.toLowerCase()}, ${FINGERPRINT} `),
    [FINGERPRINT],
  )
})

test('rejects malformed certificate fingerprints', () => {
  assert.throws(() => parseCertificateFingerprints('not-a-certificate'), /SHA-256 certificate fingerprints/)
})

test('creates the Digital Asset Links statement for the Android package', () => {
  assert.deepEqual(createAssetLinks([FINGERPRINT]), [{
    relation: [APP_LINK_RELATION],
    target: {
      namespace: 'android_app',
      package_name: ANDROID_PACKAGE_NAME,
      sha256_cert_fingerprints: [FINGERPRINT],
    },
  }])
})

test('writes an empty statement when no release fingerprint is configured', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pickaroo-assetlinks-'))
  const outputPath = join(directory, '.well-known', 'assetlinks.json')

  try {
    await writeAssetLinks({ outputPath, fingerprints: '' })
    assert.deepEqual(JSON.parse(await readFile(outputPath, 'utf8')), [])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
