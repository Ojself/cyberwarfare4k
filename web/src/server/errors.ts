export class GameError extends Error {}

export type ActionResult<T> = { ok: true; message: string; data: T } | { ok: false; message: string };
