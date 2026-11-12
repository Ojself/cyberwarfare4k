"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CountBadge } from "@/components/ui/Badge";
import { useGameEvents } from "@/lib/useGameEvents";
import styles from "./Nav.module.css";

const ITEMS = [
  { href: "/game", label: "Home" },
  { href: "/game/crime", label: "Crime" },
  { href: "/game/city", label: "City" },
  { href: "/game/inbox", label: "Inbox" },
  { href: "/game/more", label: "More" },
] as const;

export function Nav({ unread }: { unread: number }) {
  const pathname = usePathname();
  // live increments sit on top of the server count and drop when a refresh brings a new one
  const [live, setLive] = useState({ base: unread, extra: 0 });
  if (live.base !== unread) setLive({ base: unread, extra: 0 });
  const bump = () => setLive((l) => ({ ...l, extra: l.extra + 1 }));
  useGameEvents({ message: bump, notification: bump });
  const shown = unread + (live.base === unread ? live.extra : 0);
  return (
    <nav className={styles.nav} aria-label="Main">
      <Link href="/game" className={styles.brand}>
        CHW4K
        <small>cyberhackerwarfare4000</small>
      </Link>
      <ul className={styles.list}>
        {ITEMS.map((it) => {
          const on = it.href === "/game" ? pathname === it.href : pathname.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={on ? `${styles.link} ${styles.active}` : styles.link}
                aria-current={on ? "page" : undefined}
              >
                <span>
                  {it.label.toLowerCase()}
                  <span className={styles.slash} aria-hidden>
                    /
                  </span>
                </span>
                {it.href === "/game/inbox" && (
                  <span className={styles.badge}>
                    <CountBadge count={shown} label="unread" />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
