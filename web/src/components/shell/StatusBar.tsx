import { Countdown } from "@/components/ui/Countdown";
import { Meter } from "@/components/ui/Meter";
import styles from "./StatusBar.module.css";

export type StatusBarProps = {
  name: string;
  cityName: string;
  firewall: number;
  maxFirewall: number;
  battery: number;
  batteryMax: number;
  batteryNextAt: Date | null;
  bitcoins: number;
  rankName: string;
  title: string | null;
  seasonEndsAt: Date;
};

const fmt = (n: number) => n.toLocaleString("en-US");

export function StatusBar(p: StatusBarProps) {
  return (
    <header className={styles.bar} aria-label="Your status">
      <div className={styles.prompt}>
        <strong>{p.name}</strong>@{p.cityName.toLowerCase()}:~$
      </div>
      <div className={styles.btc} aria-label={`${fmt(p.bitcoins)} bitcoins`}>
        ₿ {fmt(p.bitcoins)}
      </div>
      <div className={styles.row}>
        <span className={styles.stat}>
          <Meter label="FW" value={p.firewall} max={p.maxFirewall} cells={8} />
        </span>
        <span className={styles.stat}>
          <span className={styles.key}>BAT</span>
          {p.battery}/{p.batteryMax}
          {p.batteryNextAt && (
            <span className={styles.regen} title="next battery point">
              +1 <Countdown until={p.batteryNextAt} done="now" refreshOnDone />
            </span>
          )}
        </span>
      </div>
      <div className={styles.row}>
        <span className={styles.stat}>
          <span className={styles.rank}>{p.rankName}</span>
          {p.title && <span className={styles.title}> · {p.title}</span>}
        </span>
        <span className={styles.stat}>
          <span className={styles.key}>season ends</span>
          <Countdown until={p.seasonEndsAt} done="now" />
        </span>
      </div>
    </header>
  );
}
