import { Suspense } from "react";
import { bodyguardAction, repairAction, resetStatsAction } from "@/app/(game)/actions/profile";
import { ConfirmAction } from "@/components/game/ConfirmAction";
import { PlayAction } from "@/components/game/PlayAction";
import { Meter } from "@/components/ui/Meter";
import { Panel } from "@/components/ui/Panel";
import { db } from "@/db/client";
import { config } from "@/game/config";
import { supportQuote } from "@/game/support";
import { getMyCharacter } from "@/server/game/characters";
import { requireUser } from "@/server/session";
import styles from "../screens.module.css";

const btc = (n: number) => `₿ ${n.toLocaleString("en-US")}`;

async function Service() {
  const { userId } = await requireUser();
  const me = (await getMyCharacter(db, userId, new Date()))!;
  const q = supportQuote(me);
  const full = me.firewall >= me.maxFirewall;
  const guardsMaxed = me.bodyguards.length >= config.BODYGUARD_MAX;
  const refundable = Object.entries(me.statHistory).reduce((n, [k, v]) => (k === "exp" ? n : n + (v ?? 0)), 0);

  return (
    <>
      <Panel title="balance" aside={btc(me.bitcoins)}>
        <Meter label="firewall" value={me.firewall} max={me.maxFirewall} display={`${me.firewall}/${me.maxFirewall}`} />
      </Panel>

      <Panel title="repair --firewall">
        <div className={styles.actions}>
          <div className={styles.stack}>
            <PlayAction action={repairAction} fields={{ kind: "partial" }} variant="ghost" disabled={full}>
              Partial repair
            </PlayAction>
            <span className={styles.sub}>{btc(q.partialRepair)} · restores 20%</span>
          </div>
          <div className={styles.stack}>
            <PlayAction action={repairAction} fields={{ kind: "full" }} disabled={full}>
              Full repair
            </PlayAction>
            <span className={styles.sub}>{btc(q.fullRepair)} · restores all</span>
          </div>
        </div>
        {full && <p className="dim">Firewall is intact.</p>}
      </Panel>

      <Panel title="bodyguards --hire" aside={`${me.bodyguards.length} / ${config.BODYGUARD_MAX}`}>
        {me.bodyguards.length > 0 && (
          <ul className={`${styles.stack} ${styles.plain}`}>
            {me.bodyguards.map((hp, i) => (
              <li key={i}>
                <Meter label={`guard ${i + 1}`} value={hp} max={100} />
              </li>
            ))}
          </ul>
        )}
        <div className={styles.stack}>
          <PlayAction action={bodyguardAction} disabled={guardsMaxed}>
            {guardsMaxed ? "Fully staffed" : "Hire bodyguard"}
          </PlayAction>
          {!guardsMaxed && <span className={styles.sub}>{btc(q.bodyguard)}</span>}
        </div>
      </Panel>

      <Panel title="stats --reset">
        <p className="dim">
          Refunds {refundable} spent stat {refundable === 1 ? "point" : "points"}. Exp points stay spent. Each reset costs double the last.
        </p>
        <div className={styles.stack}>
          <ConfirmAction
            action={resetStatsAction}
            prompt={`Reset your stats for ${q.statReset === 0 ? "free" : btc(q.statReset)}? This can't be undone.`}
            confirm="Confirm reset"
            disabled={refundable === 0}
          >
            Reset stats
          </ConfirmAction>
          <span className={styles.sub}>{q.statReset === 0 ? "First reset is free" : btc(q.statReset)}</span>
        </div>
      </Panel>
    </>
  );
}

export default function ServicePage() {
  return (
    <>
      <h1>~/service</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Service />
      </Suspense>
    </>
  );
}
