import { db } from "@/db/client";
import { GameError } from "@/server/errors";
import { streamEvents } from "@/server/eventStream";
import { getMyCharacter } from "@/server/game/characters";
import { getActiveSeason } from "@/server/game/seasons";
import { requireUser } from "@/server/session";

export const maxDuration = 300;

const unauthorized = () => Response.json({ error: "Not logged in" }, { status: 401 });

export async function GET(request: Request) {
  let userId: string;
  try {
    ({ userId } = await requireUser(request.headers));
  } catch (e) {
    if (e instanceof GameError) return unauthorized();
    throw e;
  }
  const me = await getMyCharacter(db, userId, new Date());
  const season = await getActiveSeason(db);
  if (!me || me.status !== "alive" || !season) return unauthorized();

  const raw = request.headers.get("last-event-id") || new URL(request.url).searchParams.get("after");
  const n = raw?.trim() ? Number(raw) : NaN;
  const after = Number.isInteger(n) && n >= 0 ? n : null;

  return new Response(streamEvents({ characterId: me.id, seasonId: season.id, after, signal: request.signal }), {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
