import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { EventFeed } from "@/components/shell/EventFeed";
import { Nav } from "@/components/shell/Nav";
import { StatusBar } from "@/components/shell/StatusBar";
import { db } from "@/db/client";
import { nextBatteryAt } from "@/game/battery";
import { config } from "@/game/config";
import { GameError } from "@/server/errors";
import { getMyCharacter } from "@/server/game/characters";
import { getActiveSeason } from "@/server/game/seasons";
import { unreadCounts } from "@/server/game/social";
import { requireUser } from "@/server/session";
import styles from "./layout.module.css";

export default function GameLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Boot />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function Boot() {
  return (
    <div className={styles.boot} aria-busy>
      <p>&gt; ssh chw4k</p>
      <p className="cursor">establishing uplink</p>
    </div>
  );
}

async function currentUserId() {
  try {
    return (await requireUser()).userId;
  } catch (e) {
    if (e instanceof GameError) return null;
    throw e;
  }
}

async function Shell({ children }: { children: ReactNode }) {
  const userId = await currentUserId();
  if (!userId) redirect("/");
  const now = new Date();
  const [me, season] = await Promise.all([getMyCharacter(db, userId, now), getActiveSeason(db)]);
  if (!me || me.status !== "alive" || !season) redirect("/create");
  const unread = await unreadCounts(db, me.id);

  return (
    <div className={styles.shell}>
      <div className={styles.status}>
        <StatusBar
          name={me.name}
          cityName={me.cityName}
          firewall={me.firewall}
          maxFirewall={me.maxFirewall}
          battery={me.battery}
          batteryMax={config.BATTERY_MAX}
          batteryNextAt={nextBatteryAt(me.battery, me.batteryUpdatedAt, now)}
          bitcoins={me.bitcoins}
          rankName={me.rankName}
          title={me.title}
          seasonEndsAt={season.endsAt}
        />
      </div>
      <div className={styles.rail}>
        <Nav unread={unread.messages + unread.notifications} token={now.getTime()} />
      </div>
      <div className={styles.feed}>
        <EventFeed />
      </div>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
