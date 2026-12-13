import { MongoBinary } from 'mongodb-memory-server';

/**
 * Runs once, before any test file. Makes sure the MongoDB binary exists (downloading it if needed),
 * so the integration test files, which start in parallel, don't all try to download it at once.
 * With MONGOMS_SYSTEM_BINARY set, this just checks the installed mongod and returns.
 */
export default async function setup(): Promise<void> {
  await MongoBinary.getPath();
}
