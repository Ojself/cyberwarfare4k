import { notFound } from "next/navigation";
import { Suspense } from "react";
import { attackAction, fraudAction } from "@/app/(game)/actions/money";
import { PlayAction } from "@/components/game/PlayAction";
import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Countdown } from "@/components/ui/Countdown";
import { Panel } from "@/components/ui/Panel";
import { db } from "@/db/client";
import { type AttackBlock, attackBlock } from "@/game/battle";
import { config } from "@/game/config";
import { getMyCharacter } from "@/server/game/characters";
import { attackTarget, publicProfile } from "@/server/game/queries";
import { requireUser } from "@/server/session";
import styles from "../../screens.module.css";

function Reason({ block, name, city }: { block: AttackBlock; name: string; city: string }) {
  switch (block.reason) {
    case "dead":
      return <>{name} is already shut down.</>;
    case "no-firewall":
      return <>You need a firewall before you can pick fights.</>;
    case "other-city":
      return (
        <>
          {name} is in {city}, not your city.
        </>
      );
    case "shielded":
      return <>{name} is under newbie protection.</>;
    case "graced":
      return (
        <>
          {name} is graced for <Countdown until={block.until} done="a moment" refreshOnDone />.
        </>
      );
  }
}

async function Profile({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const { userId } = await requireUser();
  const now = new Date();
  const [me, p, target] = await Promise.all([getMyCharacter(db, userId, now), publicProfile(db, name, now), attackTarget(db, name, now)]);
  if (!me || !p || !target) notFound();

  const isMe = target.id === me.id;
  const block = attackBlock({ ...target, sameCity: target.cityName === me.cityName }, me, now);
  const status =
    p.status === "dead" ? <Badge tone="danger">SHUT DOWN</Badge> : p.online ? <Badge tone="info">ONLINE</Badge> : <span className="dim">offline</span>;

  return (
    <>
      <h1>~/hacker/{p.name}</h1>
      <Panel title={`whois ${p.name}`} aside={status}>
        <dl className={styles.facts}>
          <dt>rank</dt>
          <dd>
            {p.rankName}
            {p.title && <span className="warn"> · {p.title}</span>}
          </dd>
          <dt>city</dt>
          <dd>{p.cityName}</dd>
          <dt>kills</dt>
          <dd>{p.kills}</dd>
          <dt>net worth</dt>
          <dd>#{p.rankings.netWorth}</dd>
          <dt>kill rank</dt>
          <dd>#{p.rankings.kills}</dd>
          <dt>joined</dt>
          <dd>{p.createdAt.toLocaleDateString("en-GB")}</dd>
        </dl>
      </Panel>
      {!isMe && p.status !== "dead" && (
        <ButtonLink href={`/game/inbox?tab=messages&to=${encodeURIComponent(p.name)}`} variant="ghost">
          Message
        </ButtonLink>
      )}
      {!isMe && (
        <Panel title={`engage ${p.name}`}>
          <div className={styles.stack}>
            <div className={styles.actions}>
              <PlayAction action={attackAction} rounds="attack" fields={{ targetId: target.id }} variant="danger" disabled={block !== null}>
                Attack
              </PlayAction>
              <PlayAction action={fraudAction} fields={{ targetId: target.id }} variant="ghost" disabled={block !== null}>
                Fraud
              </PlayAction>
            </div>
            {block && (
              <p className="dim">
                <Reason block={block} name={p.name} city={p.cityName} />
              </p>
            )}
            <p className="dim">
              attack {config.COST.attack} battery · fraud {config.COST.fraud} battery
            </p>
          </div>
        </Panel>
      )}
    </>
  );
}

export default function HackerPage({ params }: PageProps<"/game/hacker/[name]">) {
  return (
    <Suspense fallback={<p className="dim cursor">loading</p>}>
      <Profile params={params} />
    </Suspense>
  );
}
