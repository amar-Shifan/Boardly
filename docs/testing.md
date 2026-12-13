# Running the server tests

## Start the tests from `D:\`, not `d:\` (Windows)
Run `npm test` from a terminal whose folder starts with an **uppercase** drive letter:

```
cd D:\Boardly\server
npm test
```

Why: VS Code often opens its terminal as `d:\Boardly`. Vitest 5 then loads itself twice
(once as `d:/`, once as `D:/`) and every test file fails with
`Cannot read properties of undefined (reading 'config')` or `Vitest failed to find the runner`.
The tests are fine; only the drive letter's case is the problem.

## Which MongoDB the integration tests use
The integration tests use `mongodb-memory-server`. It starts a real, throwaway `mongod` on a
random port with a temporary data folder, and deletes it afterwards. It never touches Atlas or
the data of a MongoDB you have installed.

### Option 1: use the MongoDB installed on your PC (no download)
If MongoDB Community is installed, set a **user environment variable** once
(Windows: Start → "Edit environment variables for your account" → New):

```
MONGOMS_SYSTEM_BINARY = C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe
```

Open a new terminal afterwards. A warning "Possible version conflict … Using SystemBinary!" is
expected and harmless: your installed version differs from the library's default.

### Option 2: let it download MongoDB (~700 MB, once)
Without that variable, the first run downloads MongoDB, so do it on a stable connection.
`tests/global-setup.ts` downloads it once before any test file starts, so the test files
don't race each other for it.

The binary is saved to `C:\Users\<you>\.cache\mongodb-binaries\`, outside `node_modules`,
so reinstalling `node_modules` doesn't download it again. This is set in `server/package.json`:

```json
"config": { "mongodbMemoryServer": { "preferGlobalPath": true } }
```

Don't copy binaries into that folder by hand: mongodb-memory-server deletes any binary
without the `.md5` file it writes next to its own downloads, and downloads it again.
