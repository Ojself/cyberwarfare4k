"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CountBadge } from "@/components/ui/Badge";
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
                    <CountBadge count={unread} label="unread" />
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
