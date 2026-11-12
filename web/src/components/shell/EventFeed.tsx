"use client";

import { useState } from "react";
import { useGameEvents } from "@/lib/useGameEvents";
import styles from "./EventFeed.module.css";

const CAP = 50;

type Kind = "notification" | "attacked" | "message" | "death" | "online";
type Line = { id: number; at: string; kind: Kind; text: string };

// union of the payload fields emitted in src/server for the kinds shown here
type Payload = { text?: string; by?: string; kind?: string; damage?: number; stolen?: number; from?: string; name?: string };

function describe(kind: Kind, p: Payload): string {
  switch (kind) {
    case "attacked": {
      const loss = p.damage ? ` -${p.damage} FW` : p.stolen ? ` -₿${p.stolen.toLocaleString("en-US")}` : "";
      return `${p.kind === "fraud" ? "DEFRAUDED" : "HACKED"} by ${p.by}${loss}`;
    }
    case "message":
      return `new message from ${p.from}`;
    case "death":
      return `${p.name} was shut down. rip.`;
    case "online":
      return `${p.name} came online`;
    case "notification":
      return p.text ?? "";
  }
}

const clock = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

let seq = 0;

export function EventFeed() {
  const [lines, setLines] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);

  const push = (kind: Kind) => (payload: unknown) =>
    setLines((ls) => [{ id: ++seq, at: clock(), kind, text: describe(kind, payload as Payload) }, ...ls].slice(0, CAP));

  useGameEvents({
    notification: push("notification"),
    attacked: push("attacked"),
    message: push("message"),
    death: push("death"),
    online: push("online"),
  });

  return (
    <aside className={open ? styles.feed : `${styles.feed} ${styles.collapsed}`} aria-label="Live events">
      <div className={styles.head}>
        <h2 className={styles.title}>tail -f events.log</h2>
        {lines.length > 1 && (
          <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "less" : `+${lines.length - 1} more`}
          </button>
        )}
      </div>
      <ol className={styles.list} aria-live="polite" aria-relevant="additions">
        {lines.length === 0 && <li className={styles.empty}>no events yet. it&apos;s quiet. too quiet.</li>}
        {lines.map((l, i) => (
          <li key={l.id} className={i === 0 ? `${styles.line} ${styles.fresh}` : styles.line}>
            <span className={styles.time}>[{l.at}]</span>
            <span className={styles[l.kind]}>{l.text}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
