"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CountBadge } from "@/components/ui/Badge";
import { useGameEvents } from "@/lib/useGameEvents";
import { bumpLive, type Live, shownCount, syncLive } from "./liveCount";
import styles from "./Nav.module.css";

const ITEMS = [
  { href: "/game", label: "Home" },
  { href: "/game/crime", label: "Crime" },
  { href: "/game/city", label: "City" },
  { href: "/game/inbox", label: "Inbox" },
  { href: "/game/more", label: "More" },
] as const;

export function Nav({ unread, token }: { unread: number; token: number }) {
  const pathname = usePathname();
  // live increments sit on top of the server count until the next server render
  const [live, setLive] = useState<Live>({ token, extra: 0 });
  const cur = syncLive(live, token);
  if (cur !== live) setLive(cur);
  const bump = () => setLive((l) => bumpLive(syncLive(l, token)));
  useGameEvents({ message: bump, notification: bump });
  const shown = shownCount(unread, cur);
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
