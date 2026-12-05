# Playwright E2E

Run the end-to-end suite from this repository with:

```sh
npm ci
npm run test:e2e:install
npm run test:e2e
```

The runner starts the API's existing local Compose dependencies only when one is missing, then starts an isolated API stack on ports 5100/5101/5103, MongoDB database `pickaroodb_it`, and Redis database 3. It creates its test order and product through the API test helpers, runs the web app and Chromium, removes the isolated Mongo/Redis/Neo4j fixtures, and verifies that the development database and gateway are unchanged. It does not stop Docker Compose services or use the Android emulator. ScyllaDB audit rows are append-only and remain as documented by the API integration harness.

If PickarooAPI is checked out elsewhere, set `PICKAROO_API_DIR` to its directory. If any E2E port conflicts with another local process, set `IT_GATEWAY_PORT`, `IT_MONGOAPI_PORT`, `IT_AUDITAPI_PORT`, `IT_REDIS_DB`, or `E2E_WEB_PORT` before running.
