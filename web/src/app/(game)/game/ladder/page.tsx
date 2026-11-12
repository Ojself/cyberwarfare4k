import Link from "next/link";
import { Suspense } from "react";
import { Panel } from "@/components/ui/Panel";
import { type Column, Table } from "@/components/ui/Table";
import { db } from "@/db/client";
import { getMyCharacter } from "@/server/game/characters";
import { ladder } from "@/server/game/queries";
import { getActiveSeason } from "@/server/game/seasons";
import { requireUser } from "@/server/session";

type Row = Awaited<ReturnType<typeof ladder>>[number] & { pos: number };

async function Ladder() {
  const { userId } = await requireUser();
  const season = (await getActiveSeason(db))!;
  const [me, rows] = await Promise.all([getMyCharacter(db, userId, new Date()), ladder(db, season.id)]);
  const ranked: Row[] = rows.map((r, i) => ({ ...r, pos: i + 1 }));

  const columns: Column<Row>[] = [
    { header: "pos", cell: (r) => r.pos },
    {
      header: "hacker",
      primary: true,
      cell: (r) => (
        <Link href={`/game/hacker/${encodeURIComponent(r.name)}`} className="who">
          {r.name}
          {r.name === me?.name && <span className="dim"> (you)</span>}
        </Link>
      ),
    },
    { header: "rank", cell: (r) => r.rankName },
    { header: "net worth", align: "end", cell: (r) => `₿ ${r.netWorth.toLocaleString("en-US")}` },
    { header: "kills", align: "end", cell: (r) => r.kills },
    { header: "title", cell: (r) => r.title ?? "" },
  ];

  return (
    <Panel title={`ladder --season="${season.name}"`} aside={`${ranked.length} hackers`}>
      <Table columns={columns} rows={ranked} rowKey={(r) => r.name} empty="Nobody is on the ladder yet." caption="Net worth ladder" />
    </Panel>
  );
}

export default function LadderPage() {
  return (
    <>
      <h1>~/ladder</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Ladder />
      </Suspense>
    </>
  );
}
