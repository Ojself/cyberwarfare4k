"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CountBadge } from "./Badge";
import styles from "./Tabs.module.css";

export type TabItem = { href: string; label: string; count?: number };

// pass `active` when tabs differ only by search params
export function Tabs({ items, label, active }: { items: TabItem[]; label: string; active?: string }) {
  const pathname = usePathname();
  const current = active ?? pathname;
  return (
    <nav aria-label={label} className={styles.tabs}>
      {items.map((t) => {
        const on = t.href === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={on ? `${styles.tab} ${styles.active}` : styles.tab}
            aria-current={on ? "page" : undefined}
          >
            {t.label}
            {t.count !== undefined && <CountBadge count={t.count} label="unread" />}
          </Link>
        );
      })}
    </nav>
  );
}
