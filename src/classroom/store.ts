import { allRows, firstRow, runStatement } from '../db/client';
import { isoNow, randomId, secondsAgo } from '../lib/crypto';
import type { ClassmateId, TeacherId } from './cast';
import type { ClassPlan, TeacherAnswer } from './plan';
import type { ClassRequest, Level } from './teach';

const DAY_SECONDS = 24 * 60 * 60;
/** A class still "preparing" after this long lost its worker, so it stops counting. */
const PREPARING_TIMEOUT_SECONDS = 5 * 60;
/** Hands raised and notes passed in one class: generous for a person, a wall for a script. */
const MESSAGES_PER_CLASS = 40;

/** Classes that used up AI: everything except failures and abandoned preparations. */
const COUNTS_TOWARDS_LIMIT = `created_at > ? AND status != 'failed' AND NOT (status = 'preparing' AND created_at < ?)`;
const limitWindow = () => [secondsAgo(DAY_SECONDS), secondsAgo(PREPARING_TIMEOUT_SECONDS)];

export type ClassStatus = 'preparing' | 'ready' | 'finished' | 'failed';

interface ClassRow {
  id: string;
  user_id: string;
  topic: string;
  level: Level;
  teacher: TeacherId;
  status: ClassStatus;
  title: string | null;
  plan_json: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface OpenClass {
  id: string;
  status: ClassStatus;
  request: ClassRequest;
  plan: ClassPlan;
  createdAt: string;
  finishedAt: string | null;
}

type MessageInput =
  | { kind: 'question'; part: number; body: string; reply: TeacherAnswer }
  | { kind: 'note'; part: number; classmate: ClassmateId; body: string; reply: string };

export type ClassMessage = MessageInput & { id: string; createdAt: string };

export const countRecentClasses = async (db: D1Database, userId: string) => {
  const row = await firstRow<{ used: number }>(
    db,
    `SELECT COUNT(*) AS used FROM classes WHERE user_id = ? AND ${COUNTS_TOWARDS_LIMIT}`,
    [userId, ...limitWindow()],
  );

  return row?.used ?? 0;
};

/** Counting and inserting happen in one statement, so parallel requests cannot slip past a limit. */
export const reserveClass = async (
  db: D1Database,
  userId: string,
  request: ClassRequest,
  limits: { user: number; site: number },
): Promise<string | null> => {
  const id = randomId();
  const result = await runStatement(
    db,
    `INSERT INTO classes (id, user_id, topic, level, teacher, status, created_at)
     SELECT ?, ?, ?, ?, ?, 'preparing', ?
     WHERE (SELECT COUNT(*) FROM classes WHERE user_id = ? AND ${COUNTS_TOWARDS_LIMIT}) < ?
       AND (SELECT COUNT(*) FROM classes WHERE ${COUNTS_TOWARDS_LIMIT}) < ?`,
    [
      id,
      userId,
      request.topic,
      request.level,
      request.teacher,
      isoNow(),
      userId,
      ...limitWindow(),
      limits.user,
      ...limitWindow(),
      limits.site,
    ],
  );

  return result.meta.changes > 0 ? id : null;
};

export const openClass = (db: D1Database, classId: string, plan: ClassPlan) =>
  runStatement(db, `UPDATE classes SET status = 'ready', title = ?, plan_json = ? WHERE id = ?`, [
    plan.title,
    JSON.stringify(plan),
    classId,
  ]);

export const failClass = (db: D1Database, classId: string) =>
  runStatement(db, `UPDATE classes SET status = 'failed' WHERE id = ?`, [classId]);

export const finishClass = (db: D1Database, classId: string) =>
  runStatement(db, `UPDATE classes SET status = 'finished', finished_at = ? WHERE id = ? AND status = 'ready'`, [
    isoNow(),
    classId,
  ]);

/** Only the student who booked the class can open it. */
export const findClass = async (db: D1Database, classId: string, userId: string): Promise<OpenClass | null> => {
  const row = await firstRow<ClassRow>(db, `SELECT * FROM classes WHERE id = ? AND user_id = ?`, [classId, userId]);

  if (!row?.plan_json) {
    return null;
  }

  return {
    id: row.id,
    status: row.status,
    request: { topic: row.topic, level: row.level, teacher: row.teacher },
    plan: JSON.parse(row.plan_json) as ClassPlan,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  };
};

export const listClasses = async (db: D1Database, userId: string) => {
  const rows = await allRows<ClassRow & { answered: number; correct: number }>(
    db,
    `SELECT c.id, c.topic, c.level, c.teacher, c.status, c.title, c.created_at, c.finished_at,
            COUNT(a.part_index) AS answered, COALESCE(SUM(a.is_correct), 0) AS correct
     FROM classes c
     LEFT JOIN class_answers a ON a.class_id = c.id
     WHERE c.user_id = ? AND c.status IN ('ready', 'finished')
     GROUP BY c.id
     ORDER BY c.created_at DESC
     LIMIT 60`,
    [userId],
  );

  return rows.map((row) => ({
    id: row.id,
    topic: row.topic,
    title: row.title ?? row.topic,
    level: row.level,
    teacher: row.teacher,
    status: row.status,
    answered: row.answered,
    correct: row.correct,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  }));
};

/** The first answer to a check is the one that counts. */
export const saveAnswer = (
  db: D1Database,
  classId: string,
  answer: { part: number; choice: number; correct: boolean },
) =>
  runStatement(
    db,
    `INSERT OR IGNORE INTO class_answers (class_id, part_index, choice, is_correct, created_at) VALUES (?, ?, ?, ?, ?)`,
    [classId, answer.part, answer.choice, answer.correct ? 1 : 0, isoNow()],
  );

export const listAnswers = async (db: D1Database, classId: string) => {
  const rows = await allRows<{ part_index: number; choice: number; is_correct: number }>(
    db,
    `SELECT part_index, choice, is_correct FROM class_answers WHERE class_id = ? ORDER BY part_index`,
    [classId],
  );

  return rows.map((row) => ({ part: row.part_index, choice: row.choice, correct: row.is_correct === 1 }));
};

export const saveMessage = async (db: D1Database, classId: string, message: MessageInput): Promise<ClassMessage> => {
  const saved = { ...message, id: randomId(), createdAt: isoNow() };

  await runStatement(
    db,
    `INSERT INTO class_messages (id, class_id, kind, part_index, classmate, body, reply_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      saved.id,
      classId,
      saved.kind,
      saved.part,
      saved.kind === 'note' ? saved.classmate : null,
      saved.body,
      JSON.stringify(saved.reply),
      saved.createdAt,
    ],
  );

  return saved;
};

export const listMessages = async (db: D1Database, classId: string): Promise<ClassMessage[]> => {
  const rows = await allRows<{
    id: string;
    kind: 'question' | 'note';
    part_index: number;
    classmate: ClassmateId | null;
    body: string;
    reply_json: string;
    created_at: string;
  }>(db, `SELECT * FROM class_messages WHERE class_id = ? ORDER BY created_at`, [classId]);

  return rows.map(
    (row) =>
      ({
        id: row.id,
        kind: row.kind,
        part: row.part_index,
        ...(row.classmate ? { classmate: row.classmate } : {}),
        body: row.body,
        reply: JSON.parse(row.reply_json),
        createdAt: row.created_at,
      }) as ClassMessage,
  );
};

export const hasRoomForMessages = async (db: D1Database, classId: string) => {
  const row = await firstRow<{ sent: number }>(
    db,
    `SELECT COUNT(*) AS sent FROM class_messages WHERE class_id = ?`,
    [classId],
  );

  return (row?.sent ?? 0) < MESSAGES_PER_CLASS;
};
