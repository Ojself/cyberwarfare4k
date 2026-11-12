"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Countdown } from "@/components/ui/Countdown";
import { type Column, Table } from "@/components/ui/Table";
import { type LocalRow, type LocalsEvent, localsReducer } from "@/game/localsState";
import { useGameEvents } from "@/lib/useGameEvents";

const columns: Column<LocalRow>[] = [
  {
    header: "hacker",
    primary: true,
    cell: (r) => (
      <Link href={`/game/hacker/${encodeURIComponent(r.name)}`} className="who">
        {r.name}
      </Link>
    ),
  },
  { header: "rank", cell: (r) => (r.title ? `${r.rankName} · ${r.title}` : r.rankName) },
  { header: "status", cell: (r) => (r.online ? <Badge tone="info">ONLINE</Badge> : <span className="dim">offline</span>) },
  { header: "grace", cell: (r) => (r.graceUntil ? <Countdown until={r.graceUntil} done="clear" /> : <span className="dim">none</span>) },
  { header: "shield", cell: (r) => (r.shielded ? <Badge tone="warn">SHIELD</Badge> : <span className="dim">none</span>) },
];

export function LiveLocals({ rows }: { rows: LocalRow[] }) {
  const [list, setList] = useState(rows);
  const [seen, setSeen] = useState(rows);
  // a router.refresh() delivers authoritative rows; drop patches made against the old ones
  if (seen !== rows) {
    setSeen(rows);
    setList(rows);
  }

  const patch = (type: LocalsEvent["type"]) => (payload: unknown) =>
    setList((l) => localsReducer(l, { type, payload } as LocalsEvent));
  useGameEvents({ grace: patch("grace"), online: patch("online"), death: patch("death") });

  return <Table columns={columns} rows={list} rowKey={(r) => r.id} empty="Nobody else is in this city. Spooky." caption="Hackers in your city" />;
}
