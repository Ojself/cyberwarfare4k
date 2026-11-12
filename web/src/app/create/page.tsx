import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateForm } from "@/components/auth/CreateForm";
import { Panel } from "@/components/ui/Panel";
import { db } from "@/db/client";
import { getMyCharacter } from "@/server/game/characters";
import { listCities } from "@/server/game/queries";
import { getActiveSeason } from "@/server/game/seasons";
import { optionalUserId } from "@/server/session";
import styles from "../landing.module.css";

async function Create() {
  const userId = await optionalUserId();
  if (!userId) redirect("/");
  const now = new Date();
  const [me, season, cities] = await Promise.all([getMyCharacter(db, userId, now), getActiveSeason(db), listCities(db)]);
  const running = season && now < season.endsAt;
  if (me?.status === "alive" && running) redirect("/game");
  if (!running) {
    return (
      <Panel title="season --status">
        <p>No season is running right now. Check back soon.</p>
      </Panel>
    );
  }
  return (
    <>
      {me && (
        <p className="err" role="status">
          <span className="who">{me.name}</span> was shut down. Rest in pieces.
        </p>
      )}
      <Panel title="hacker --new">
        <CreateForm cities={cities.map((c) => c.name)} />
      </Panel>
    </>
  );
}

export default function CreatePage() {
  return (
    <main className={styles.page}>
      <h1>~/create</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Create />
      </Suspense>
    </main>
  );
}
