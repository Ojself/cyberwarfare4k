import { Suspense } from "react";
import { travelAction } from "@/app/(game)/actions/profile";
import { LiveLocals } from "@/components/game/LiveLocals";
import { PlayAction } from "@/components/game/PlayAction";
import { Panel } from "@/components/ui/Panel";
import { type Column, Table } from "@/components/ui/Table";
import { db } from "@/db/client";
import { config } from "@/game/config";
import { toLocalRows } from "@/game/localsState";
import { getMyCharacter } from "@/server/game/characters";
import { listCities, locals } from "@/server/game/queries";
import { requireUser } from "@/server/session";

type City = Awaited<ReturnType<typeof listCities>>[number];

async function CityScreen() {
  const { userId } = await requireUser();
  const now = new Date();
  const me = (await getMyCharacter(db, userId, now))!;
  const [nearby, cities] = await Promise.all([locals(db, me.id, now), listCities(db)]);

  const columns: Column<City>[] = [
    { header: "city", primary: true, cell: (c) => c.name },
    { header: "price", cell: (c) => `₿ ${c.travelPrice.toLocaleString("en-US")} + ${config.COST.travel} battery` },
    {
      header: "",
      align: "end",
      cell: (c) => (
        <PlayAction action={travelAction} fields={{ cityId: c.id }} variant="ghost" disabled={c.name === me.cityName}>
          {c.name === me.cityName ? "You are here" : "Travel"}
        </PlayAction>
      ),
    },
  ];

  return (
    <>
      <Panel title={`locals --city=${me.cityName.toLowerCase()}`} aside={`${nearby.length} here`}>
        <LiveLocals rows={toLocalRows(nearby, now)} />
      </Panel>
      <Panel title="vpn --connect">
        <Table columns={columns} rows={cities} rowKey={(c) => c.id} empty="No cities." caption="Cities" />
      </Panel>
    </>
  );
}

export default function CityPage() {
  return (
    <>
      <h1>~/city</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <CityScreen />
      </Suspense>
    </>
  );
}
