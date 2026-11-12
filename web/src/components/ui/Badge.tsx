import type { ReactNode } from "react";
import styles from "./Badge.module.css";

export type Tone = "neutral" | "ok" | "warn" | "danger" | "info";

// status tag rendered as [ONLINE]
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span className={styles.count} aria-label={`${count} ${label}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}
