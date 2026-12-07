# Android App Links for password recovery

The Android app declares an App Link for `https://pickaroo-web.onrender.com/reset-password`. The web build creates `dist/.well-known/assetlinks.json` after Vite finishes, so Render serves the JSON file directly instead of the SPA fallback.

To enable Android's domain verification, configure `ANDROID_RELEASE_CERT_SHA256` in the Render static site's build environment. Its value is one or more SHA-256 fingerprints of the certificate used to sign the production Android package, separated by commas. This fingerprint is public certificate metadata; never configure or commit the signing key or keystore password here.

The Android package name is `com.example.pikaroo`. Use the release signing certificate fingerprint, including the Play App Signing certificate if Google Play signs the distributed app. A debug or upload key fingerprint is not interchangeable with the certificate that signs installed releases.

If the environment variable is absent, the build emits a valid empty statement and warns that Android App Links remain unverified. Configure the variable and redeploy the Render static site to complete verification. The web reset-password page continues to work in a browser while verification is pending.
