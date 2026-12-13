import bcrypt from 'bcryptjs';

// Cost 12 ≈ a few hundred ms per hash: slow enough to hurt brute force, fast enough for a login.
const BCRYPT_COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
