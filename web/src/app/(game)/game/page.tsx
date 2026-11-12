import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { db } from "@/db/client";
import { getMyCharacter } from "@/server/game/characters";
import { locals } from "@/server/game/queries";
import { requireUser } from "@/server/session";
import styles from "./screens.module.css";

const fmt = (n: number) => n.toLocaleString("en-US");

async function Home() {
  const { userId } = await requireUser();
  const now = new Date();
  const me = (await getMyCharacter(db, userId, now))!;
  const nearby = await locals(db, me.id, now);
  const online = nearby.filter((l) => l.online);

  return (
    <>
      <Panel title="whoami">
        <dl className={styles.facts}>
          <dt>rank</dt>
          <dd>
            {me.rankName}
            {me.title && <span className="warn"> · {me.title}</span>}
          </dd>
          <dt>exp</dt>
          <dd>
            {fmt(me.exp)} / {fmt(me.expToNext)}
          </dd>
          <dt>city</dt>
          <dd>{me.cityName}</dd>
          <dt>kills</dt>
          <dd>{fmt(me.kills)}</dd>
          <dt>honour</dt>
          <dd>{me.honour}</dd>
          <dt>stat points</dt>
          <dd>{me.statPoints}</dd>
        </dl>
      </Panel>

      <Panel title={`locals --city=${me.cityName.toLowerCase()}`} aside={`${nearby.length} here · ${online.length} online`}>
        {online.length > 0 ? (
          <p>
            online now:{" "}
            {online.map((l, i) => (
              <span key={l.id}>
                {i > 0 && ", "}
                <Link href={`/game/hacker/${encodeURIComponent(l.name)}`} className="who">
                  {l.name}
                </Link>
              </span>
            ))}
          </p>
        ) : (
          <p className="dim">Nobody is online in {me.cityName}. Go bother someone else.</p>
        )}
        <ButtonLink href="/game/city" variant="ghost">
          Open city
        </ButtonLink>
      </Panel>

      <Panel title="crime --help">
        <p className="dim">Battery is the clock. Spend it on petty hacks, crimes, or on someone who is not graced.</p>
        <ButtonLink href="/game/crime" variant="ghost">
          Go to crime
        </ButtonLink>
      </Panel>
    </>
  );
}

export default function GameHome() {
  return (
    <>
      <h1>~/home</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Home />
      </Suspense>
    </>
  );
}
