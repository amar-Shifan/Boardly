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

## The first run downloads MongoDB (~700 MB)
The integration tests use `mongodb-memory-server`, which runs a real, throwaway MongoDB.
The first run downloads the binary, so do it on a stable connection. If it is slow, the
first test file may time out; run `npm test` again once the download has finished.

The binary is saved to `C:\Users\<you>\.cache\mongodb-binaries\`, outside `node_modules`,
so deleting or reinstalling `node_modules` doesn't download it again. This is set in
`server/package.json`:

```json
"config": { "mongodbMemoryServer": { "preferGlobalPath": true } }
```
