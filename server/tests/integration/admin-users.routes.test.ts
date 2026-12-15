import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createContainer, type Container } from '../../src/container.js';
import { seedAdmin } from '../../src/modules/users/seed-admin.js';
import type { NewUser, User } from '../../src/modules/users/user.types.js';
import { FakeEmailService } from '../fakes/fake-email.service.js';
import { clearDb, startMongo, stopMongo } from './setup/mongo.js';

const BASE = '/api/v1/admin/users';
const ADMIN = { name: 'Boardly Admin', email: 'admin@boardly.app', password: 'Admin#2026pass' };
const USER_PASSWORD = 'Strong#Pass1';
const UNKNOWN_ID = '64b7f0f0f0f0f0f0f0f0f0f0';

let app: Express;
let container: Container;
let fakeEmail: FakeEmailService;
let adminToken: string;

beforeAll(startMongo);
afterAll(stopMongo);

// Fresh database and app; one admin, seeded the same way as `npm run seed:admin`, then logged in.
beforeEach(async () => {
  await clearDb();
  fakeEmail = new FakeEmailService();
  container = createContainer({ emailService: fakeEmail });
  app = createApp(container.apiRouter);

  await seedAdmin(container.repositories.users, ADMIN);
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: ADMIN.email, password: ADMIN.password });
  adminToken = login.body.data.accessToken;
});

// ---------- helpers ----------

const asAdmin = (token = adminToken) => ({ Authorization: `Bearer ${token}` });

let counter = 0;
/** A user straight in the database (for list data; can't log in). */
function createUser(overrides: Partial<NewUser> = {}): Promise<User> {
  counter += 1;
  return container.repositories.users.create({
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    passwordHash: 'not-a-real-hash',
    role: 'student',
    termsAcceptedAt: new Date(),
    isEmailVerified: true,
    ...overrides,
  });
}

/** A real user: registers and verifies through the API, so they have an access token and a cookie. */
async function signedUpUser(email = 'rahul@gmail.com') {
  await request(app).post('/api/v1/auth/register').send({
    name: 'Rahul Nair',
    email,
    password: USER_PASSWORD,
    role: 'student',
    acceptTerms: true,
  });
  const verified = await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ email, code: fakeEmail.lastCodeFor(email) });
  const setCookie = (verified.headers['set-cookie'] as unknown as string[]).find((c) =>
    c.startsWith('rt='),
  )!;
  return {
    id: verified.body.data.user.id as string,
    accessToken: verified.body.data.accessToken as string,
    cookie: setCookie.split(';')[0],
  };
}

// ---------- access ----------

describe('access control', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get(BASE);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 403 FORBIDDEN for a logged-in non-admin', async () => {
    const student = await signedUpUser();

    const res = await request(app).get(BASE).set(asAdmin(student.accessToken));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

// ---------- GET /admin/users ----------

describe('GET /admin/users', () => {
  it('paginates and returns meta with total and totalPages', async () => {
    for (let i = 0; i < 24; i++) await createUser(); // + the admin = 25 users

    const res = await request(app).get(`${BASE}?page=3&limit=10`).set(asAdmin());

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta).toEqual({ page: 3, limit: 10, total: 25, totalPages: 3 });
  });

  it('uses page 1, limit 20 and returns the spec item shape by default', async () => {
    await createUser();

    const res = await request(app).get(BASE).set(asAdmin());

    expect(res.body.meta).toMatchObject({ page: 1, limit: 20 });
    expect(Object.keys(res.body.data[0]).sort()).toEqual([
      'avatarUrl',
      'blockReason',
      'blockedAt',
      'createdAt',
      'email',
      'id',
      'isEmailVerified',
      'lastLoginAt',
      'name',
      'planCode',
      'role',
      'status',
    ]);
  });

  it('searches by name and by email, case-insensitively', async () => {
    await createUser({ name: 'Anjali Menon', email: 'anjali.menon@gmail.com' });
    await createUser({ name: 'Priya Das', email: 'priya@yahoo.com' });

    const byName = await request(app).get(`${BASE}?search=MENON`).set(asAdmin());
    expect(byName.body.data.map((u: User) => u.name)).toEqual(['Anjali Menon']);

    const byEmail = await request(app).get(`${BASE}?search=Yahoo.com`).set(asAdmin());
    expect(byEmail.body.data.map((u: User) => u.email)).toEqual(['priya@yahoo.com']);
  });

  it('filters by role and by status', async () => {
    await createUser({ name: 'Tutor One', role: 'tutor' });
    const blocked = await createUser({ name: 'Blocked Student' });
    await createUser({ name: 'Active Student' });
    await container.repositories.users.update(blocked.id, { status: 'blocked' });

    const tutors = await request(app).get(`${BASE}?role=tutor`).set(asAdmin());
    expect(tutors.body.data.map((u: User) => u.name)).toEqual(['Tutor One']);

    const blockedUsers = await request(app).get(`${BASE}?status=blocked`).set(asAdmin());
    expect(blockedUsers.body.data.map((u: User) => u.name)).toEqual(['Blocked Student']);

    const activeStudents = await request(app)
      .get(`${BASE}?role=student&status=active`)
      .set(asAdmin());
    expect(activeStudents.body.data.map((u: User) => u.name)).toEqual(['Active Student']);
  });

  it('sorts by an allowed field', async () => {
    await createUser({ name: 'Zara' });
    await createUser({ name: 'Aarav' });

    const res = await request(app).get(`${BASE}?sort=name&role=student`).set(asAdmin());

    expect(res.body.data.map((u: User) => u.name)).toEqual(['Aarav', 'Zara']);
  });

  it('rejects a sort that is not on the allow-list with 400', async () => {
    const res = await request(app).get(`${BASE}?sort=passwordHash`).set(asAdmin());

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: { sort: expect.any(String) },
    });
  });

  it('rejects a limit above 100 with 400', async () => {
    const res = await request(app).get(`${BASE}?limit=101`).set(asAdmin());

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('limit');
  });
});

// ---------- GET /admin/users/:id ----------

describe('GET /admin/users/:id', () => {
  it('returns the detail shape', async () => {
    const user = await createUser({ name: 'Anjali Menon' });

    const res = await request(app).get(`${BASE}/${user.id}`).set(asAdmin());

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      id: user.id,
      name: 'Anjali Menon',
      timezone: 'Asia/Kolkata',
      blockedBy: null,
      blockedByName: null,
      updatedAt: expect.any(String),
    });
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('names the admin who blocked the user', async () => {
    const user = await createUser();
    await request(app)
      .patch(`${BASE}/${user.id}/block`)
      .set(asAdmin())
      .send({ reason: 'Spam messages' })
      .expect(200);

    const res = await request(app).get(`${BASE}/${user.id}`).set(asAdmin());

    expect(res.body.data.user).toMatchObject({
      status: 'blocked',
      blockedBy: expect.any(String),
      blockedByName: ADMIN.name,
    });
  });

  it('returns 400 for an invalid id', async () => {
    const res = await request(app).get(`${BASE}/not-an-id`).set(asAdmin());

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: { id: 'Invalid id' },
    });
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get(`${BASE}/${UNKNOWN_ID}`).set(asAdmin());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

// ---------- block / unblock ----------

describe('PATCH /admin/users/:id/block and /unblock', () => {
  const block = (id: string, body: object) =>
    request(app).patch(`${BASE}/${id}/block`).set(asAdmin()).send(body);
  const unblock = (id: string) => request(app).patch(`${BASE}/${id}/unblock`).set(asAdmin());

  it('blocks a user: their next /auth/me is 403 ACCOUNT_BLOCKED and their refresh is 401', async () => {
    const victim = await signedUpUser();
    // Before: their session works
    expect(
      (await request(app).get('/api/v1/auth/me').set(asAdmin(victim.accessToken))).status,
    ).toBe(200);

    const res = await block(victim.id, { reason: '  Spam messages  ' });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      id: victim.id,
      status: 'blocked',
      blockReason: 'Spam messages', // trimmed by the schema
      blockedAt: expect.any(String),
    });

    // The same, still-unexpired access token is refused on the very next request
    const me = await request(app).get('/api/v1/auth/me').set(asAdmin(victim.accessToken));
    expect(me.status).toBe(403);
    expect(me.body.error).toMatchObject({
      code: 'ACCOUNT_BLOCKED',
      message: 'Your account has been blocked. Reason: Spam messages',
    });

    // Their refresh token was revoked
    const refresh = await request(app).post('/api/v1/auth/refresh').set('Cookie', victim.cookie);
    expect(refresh.status).toBe(401);

    // Blocking again → 409
    expect((await block(victim.id, { reason: 'Again' })).status).toBe(409);
  });

  it('validates the reason (required, 3–200 characters)', async () => {
    const user = await createUser();

    const missing = await block(user.id, {});
    expect(missing.status).toBe(400);
    expect(missing.body.error.fields).toHaveProperty('reason');

    const tooShort = await block(user.id, { reason: '  ab ' });
    expect(tooShort.status).toBe(400);

    const tooLong = await block(user.id, { reason: 'x'.repeat(201) });
    expect(tooLong.status).toBe(400);
  });

  it('refuses to block yourself (400) or another admin (403)', async () => {
    const admin = await container.repositories.users.findByEmail(ADMIN.email);
    const otherAdmin = await createUser({ role: 'admin' });

    const self = await block(admin!.id, { reason: 'Testing' });
    expect(self.status).toBe(400);
    expect(self.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: "You can't block your own account",
    });

    const other = await block(otherAdmin.id, { reason: 'Testing' });
    expect(other.status).toBe(403);
    expect(other.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 when blocking an unknown user', async () => {
    expect((await block(UNKNOWN_ID, { reason: 'Testing' })).status).toBe(404);
  });

  it('unblocks a user so they can log in again; unblocking twice is 409', async () => {
    const victim = await signedUpUser();
    await block(victim.id, { reason: 'Spam messages' });

    const res = await unblock(victim.id);

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      status: 'active',
      blockReason: null,
      blockedAt: null,
    });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rahul@gmail.com', password: USER_PASSWORD });
    expect(login.status).toBe(200);

    const again = await unblock(victim.id);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });
});
