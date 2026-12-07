import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const ANDROID_PACKAGE_NAME = 'com.example.pikaroo'
export const APP_LINK_RELATION = 'delegate_permission/common.handle_all_urls'

const SHA256_FINGERPRINT = /^(?:[A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2}$/

export function parseCertificateFingerprints(value = '') {
  const fingerprints = value
    .split(',')
    .map((fingerprint) => fingerprint.trim().toUpperCase())
    .filter(Boolean)

  for (const fingerprint of fingerprints) {
    if (!SHA256_FINGERPRINT.test(fingerprint)) {
      throw new Error('ANDROID_RELEASE_CERT_SHA256 must contain comma-separated SHA-256 certificate fingerprints in colon-separated format.')
    }
  }

  return [...new Set(fingerprints)]
}

export function createAssetLinks(fingerprints) {
  if (fingerprints.length === 0) return []

  return [{
    relation: [APP_LINK_RELATION],
    target: {
      namespace: 'android_app',
      package_name: ANDROID_PACKAGE_NAME,
      sha256_cert_fingerprints: fingerprints,
    },
  }]
}

export async function writeAssetLinks({ outputPath = resolve('dist/.well-known/assetlinks.json'), fingerprints = process.env.ANDROID_RELEASE_CERT_SHA256 } = {}) {
  const parsedFingerprints = parseCertificateFingerprints(fingerprints)
  const content = `${JSON.stringify(createAssetLinks(parsedFingerprints), null, 2)}\n`

  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, content, 'utf8')

  if (parsedFingerprints.length === 0) {
    console.warn('Android App Links are not verified: set ANDROID_RELEASE_CERT_SHA256 to the release signing certificate fingerprint in the Render build environment.')
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : ''
if (invokedPath === import.meta.url) {
  await writeAssetLinks()
}

