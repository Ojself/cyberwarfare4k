import { and, eq, inArray } from "drizzle-orm";
import { db, type Tx } from "@/db/client";
import { character, season } from "@/db/schema";
import { batteryAnchor, currentBattery } from "@/game/battery";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { currentHonour, honourAnchor } from "@/game/honour";
import { cryptoRng, type Rng } from "@/game/rng";
import { type ActionResult, GameError } from "@/server/errors";
import type { Character } from "@/server/game/characters";
import type { Season } from "@/server/game/seasons";

// battery/honour materialized to `now`; *UpdatedAt hold the regen anchors
export type Locked = Character;

export type ActionCtx = {
  tx: Tx;
  me: Locked;
  targets: Map<string, Locked>;
  now: Date;
  rng: Rng;
  season: Season;
};

function materialize(c: Character, now: Date): Locked {
  return {
    ...c,
    battery: currentBattery(c.battery, c.batteryUpdatedAt, now),
    batteryUpdatedAt: batteryAnchor(c.battery, c.batteryUpdatedAt, now),
    honour: currentHonour(c.honour, c.honourUpdatedAt, now),
    honourUpdatedAt: honourAnchor(c.honour, c.honourUpdatedAt, now),
  };
}

export async function runAction<T>(
  opts: { userId: string; targetIds?: string[]; now?: Date; rng?: Rng },
  fn: (ctx: ActionCtx) => Promise<{ message: string; data: T }>,
): Promise<ActionResult<T>> {
  const now = opts.now ?? new Date();
  const rng = opts.rng ?? cryptoRng;
  try {
    return await db.transaction(async (tx) => {
      const [s] = await tx.select().from(season).where(eq(season.status, "active")).for("share");
      if (!s || now >= s.endsAt) throw new GameError(copy.seasonOver);

      const [mine] = await tx
        .select({ id: character.id })
        .from(character)
        .where(and(eq(character.userId, opts.userId), eq(character.seasonId, s.id), eq(character.status, "alive")));
      if (!mine) throw new GameError(copy.dead);

      const targetIds = opts.targetIds ?? [];
      // one statement, id order: concurrent actions on overlapping sets lock in the same order.
      // NO KEY UPDATE, not UPDATE: FK inserts (notification, event, message) take KEY SHARE on the referenced row
      const rows = await tx
        .select()
        .from(character)
        .where(and(inArray(character.id, [...new Set([mine.id, ...targetIds])]), eq(character.seasonId, s.id)))
        .orderBy(character.id)
        .for("no key update");
      const locked = new Map(rows.map((r) => [r.id, materialize(r, now)]));

      const me = locked.get(mine.id);
      // may have died between the unlocked lookup and the lock
      if (!me || me.status !== "alive") throw new GameError(copy.dead);
      if (me.lastActionAt && now.getTime() - me.lastActionAt.getTime() < config.ACTION_THROTTLE_MS) {
        throw new GameError(copy.slowDown);
      }

      const targets = new Map<string, Locked>();
      for (const id of targetIds) {
        const t = locked.get(id);
        if (!t) throw new GameError(copy.noSuchHacker);
        targets.set(id, t);
      }

      const out = await fn({ tx, me, targets, now, rng, season: s });
      // targeted update so it can't clobber writes fn made outside saveCharacter (e.g. killCharacter)
      await tx.update(character).set({ lastActionAt: now, lastSeenAt: now }).where(eq(character.id, me.id));
      return { ok: true as const, ...out };
    });
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

export function spendBattery(me: Locked, cost: number): void {
  if (me.battery < cost) throw new GameError(copy.insufficientBattery);
  // batteryUpdatedAt is already the batteryAnchor from materialize, so partial regen survives the spend
  me.battery -= cost;
}

export async function saveCharacter(tx: Tx, c: Locked): Promise<void> {
  // drizzle skips undefined keys, leaving immutable columns untouched
  await tx
    .update(character)
    .set({ ...c, id: undefined, userId: undefined, seasonId: undefined, createdAt: undefined })
    .where(eq(character.id, c.id));
}
