import { Suspense } from "react";
import { crimeAction, pettyAction } from "@/app/(game)/actions/money";
import { PlayAction } from "@/components/game/PlayAction";
import { Countdown } from "@/components/ui/Countdown";
import { Panel } from "@/components/ui/Panel";
import { type Column, Table } from "@/components/ui/Table";
import { db } from "@/db/client";
import { config } from "@/game/config";
import { getMyCharacter } from "@/server/game/characters";
import { listCrimes } from "@/server/game/crimes";
import { requireUser } from "@/server/session";
import styles from "../screens.module.css";

type Crime = Awaited<ReturnType<typeof listCrimes>>[number];

const columns: Column<Crime>[] = [
  {
    header: "crime",
    primary: true,
    cell: (c) => (
      <>
        {c.name}
        <span className={styles.sub}>{c.description}</span>
      </>
    ),
  },
  { header: "type", cell: (c) => c.crimeType },
  {
    header: "cooldown",
    cell: (c) => (c.availableAt ? <Countdown until={c.availableAt} done="ready" refreshOnDone /> : <span className="ok">ready</span>),
  },
  {
    header: "",
    align: "end",
    cell: (c) => (
      <PlayAction action={crimeAction} rounds="crime" fields={{ crimeId: c.id }} disabled={c.availableAt !== null} variant="ghost">
        Run
      </PlayAction>
    ),
  },
];

async function Crimes() {
  const { userId } = await requireUser();
  const now = new Date();
  const me = (await getMyCharacter(db, userId, now))!;
  const crimes = await listCrimes(db, me.id, now);
  return (
    <>
      <Panel title="petty --hack" aside={`${config.COST.petty} battery`}>
        <div id="petty" className={styles.stack}>
          <p className="dim">Small, quick and mostly harmless. Skills improve with every win.</p>
          <PlayAction action={pettyAction}>Petty hack</PlayAction>
        </div>
      </Panel>
      <Panel title="crimes --list" aside={`${config.COST.crime} battery each`}>
        <Table columns={columns} rows={crimes} rowKey={(c) => c.id} empty="No crimes on the menu." caption="Crimes" />
      </Panel>
    </>
  );
}

export default function CrimePage() {
  return (
    <>
      <h1>~/crime</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Crimes />
      </Suspense>
    </>
  );
}
