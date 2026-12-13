import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../../../src/config/db.js';
import { OtpModel } from '../../../src/modules/auth/otp.model.js';
import { RefreshTokenModel } from '../../../src/modules/auth/refresh-token.model.js';
import { UserModel } from '../../../src/modules/users/user.model.js';

// A throwaway MongoDB per test file: real queries and indexes, nothing touches Atlas.
let server: MongoMemoryServer | undefined;

export async function startMongo(): Promise<void> {
  server = await MongoMemoryServer.create();
  await connectDb(server.getUri('boardly-test'));
  // Build the indexes now: the unique and TTL index tests need them to exist.
  await Promise.all([UserModel.init(), OtpModel.init(), RefreshTokenModel.init()]);
}

export async function clearDb(): Promise<void> {
  const collections = await mongoose.connection.db?.collections();
  await Promise.all((collections ?? []).map((collection) => collection.deleteMany({})));
}

export async function stopMongo(): Promise<void> {
  await disconnectDb();
  await server?.stop();
}
