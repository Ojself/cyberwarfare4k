import { type ReactNode, Suspense } from "react";
import { EventFeed } from "@/components/shell/EventFeed";
import { Nav } from "@/components/shell/Nav";
import { StatusBar } from "@/components/shell/StatusBar";
import { db } from "@/db/client";
import { nextBatteryAt } from "@/game/battery";
import { config } from "@/game/config";
import { unreadCounts } from "@/server/game/social";
import { requirePlayer } from "@/server/session";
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

async function Shell({ children }: { children: ReactNode }) {
  const { me, season } = await requirePlayer();
  const now = new Date();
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
