import { firstRow, runStatement } from '../db/client';
import {
  addSeconds,
  hashPassword,
  hashValue,
  isoNow,
  randomId,
  randomToken,
  secondsAgo,
  verifyPassword,
} from '../lib/crypto';
import type { AppBindings, AuthUser } from '../types';

/**
 * A page that fires several requests with an expired access token refreshes several
 * times with the same refresh token. A just-rotated token stays usable this long, so
 * the slower requests do not sign the user out.
 */
const ROTATION_GRACE_SECONDS = 30;

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: AuthUser['role'];
  status: string;
  email_verified_at: string | null;
}

interface NewUser {
  email: string;
  password: string;
  displayName: string;
}

interface SessionInput {
  ttlSeconds: number;
  ipAddress: string | null;
  userAgent: string | null;
}

const USER_COLUMNS = 'id, email, password_hash, role, status, email_verified_at';

export const mapUserRowToAuthUser = (user: UserRow): AuthUser => ({
  id: user.id,
  email: user.email,
  role: user.role,
  status: user.status,
  emailVerifiedAt: user.email_verified_at,
});

export const findUserByEmail = (db: D1Database, email: string) =>
  firstRow<UserRow>(db, `SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`, [email]);

export const findUserById = (db: D1Database, userId: string) =>
  firstRow<UserRow>(db, `SELECT ${USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`, [userId]);

export const getUserWithProfile = async (db: D1Database, userId: string) => {
  const row = await firstRow<UserRow & { display_name: string }>(
    db,
    `SELECT u.id, u.email, u.password_hash, u.role, u.status, u.email_verified_at, p.display_name
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId],
  );

  return row ? { user: mapUserRowToAuthUser(row), profile: { displayName: row.display_name } } : null;
};

const insertUser = async (
  db: D1Database,
  user: { id: string; email: string; passwordHash: string; status: 'active' | 'guest'; displayName: string },
) => {
  const now = isoNow();

  await db.batch([
    db
      .prepare(
        `INSERT INTO users (id, email, password_hash, role, status, email_verified_at, created_at, updated_at)
         VALUES (?, ?, ?, 'user', ?, NULL, ?, ?)`,
      )
      .bind(user.id, user.email, user.passwordHash, user.status, now, now),
    db.prepare(`INSERT INTO profiles (user_id, display_name) VALUES (?, ?)`).bind(user.id, user.displayName),
  ]);

  return findUserById(db, user.id);
};

export const createUser = async (db: D1Database, payload: NewUser) =>
  insertUser(db, {
    id: randomId(),
    email: payload.email,
    passwordHash: await hashPassword(payload.password),
    status: 'active',
    displayName: payload.displayName,
  });

const guestKey = (userId: string) => `guest_session:${userId}`;

export const createGuestUser = async (env: AppBindings, db: D1Database, payload: { ttlSeconds: number }) => {
  const id = randomId();

  await env.CACHE.put(guestKey(id), '1', { expirationTtl: payload.ttlSeconds });

  return insertUser(db, {
    id,
    email: `guest-${id}@guest.skillset.ai`,
    // Not a hash of anything, so no password can ever match it.
    passwordHash: `guest:${randomToken(24)}`,
    status: 'guest',
    displayName: 'New kid',
  });
};

export const isGuestSessionValid = async (env: AppBindings, userId: string) =>
  Boolean(await env.CACHE.get(guestKey(userId)));

/** Turns a guest into a full account in place. Returns null when the user is not a guest. */
export const upgradeGuest = async (db: D1Database, userId: string, payload: NewUser) => {
  const result = await runStatement(
    db,
    `UPDATE users SET email = ?, password_hash = ?, status = 'active', updated_at = ? WHERE id = ? AND status = 'guest'`,
    [payload.email, await hashPassword(payload.password), isoNow(), userId],
  );

  if (result.meta.changes === 0) {
    return null;
  }

  await runStatement(db, `UPDATE profiles SET display_name = ? WHERE user_id = ?`, [payload.displayName, userId]);
  return findUserById(db, userId);
};

export const validateUserPassword = async (user: UserRow, password: string) =>
  user.status !== 'guest' && verifyPassword(password, user.password_hash);

export const createRefreshSession = async (db: D1Database, payload: SessionInput & { userId: string }) => {
  const plainToken = randomToken(48);

  await runStatement(
    db,
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked_at, created_at, ip_address, user_agent)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`,
    [
      randomId(),
      payload.userId,
      await hashValue(plainToken),
      addSeconds(payload.ttlSeconds),
      isoNow(),
      payload.ipAddress,
      payload.userAgent,
    ],
  );

  return { plainToken };
};

/** Logging out expires the token as well, so the rotation grace period does not apply to it. */
export const revokeRefreshToken = async (db: D1Database, plainToken: string) => {
  const now = isoNow();

  await runStatement(db, `UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?), expires_at = ? WHERE token_hash = ?`, [
    now,
    now,
    await hashValue(plainToken),
  ]);
};

export const findSessionUserId = async (db: D1Database, plainToken: string) => {
  const session = await firstRow<{ user_id: string }>(
    db,
    `SELECT user_id
     FROM refresh_tokens
     WHERE token_hash = ?
       AND expires_at > ?
       AND (revoked_at IS NULL OR revoked_at > ?)
     LIMIT 1`,
    [await hashValue(plainToken), isoNow(), secondsAgo(ROTATION_GRACE_SECONDS)],
  );

  return session?.user_id ?? null;
};

export const rotateRefreshSession = async (db: D1Database, payload: SessionInput & { plainToken: string }) => {
  const userId = await findSessionUserId(db, payload.plainToken);

  if (!userId) {
    return null;
  }

  await runStatement(db, `UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`, [
    isoNow(),
    await hashValue(payload.plainToken),
  ]);

  return { userId, ...(await createRefreshSession(db, { ...payload, userId })) };
};
