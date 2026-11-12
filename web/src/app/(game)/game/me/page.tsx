import { Suspense } from "react";
import { statPointAction, weaponAction } from "@/app/(game)/actions/profile";
import { PlayAction } from "@/components/game/PlayAction";
import { Panel } from "@/components/ui/Panel";
import { type Column, Table } from "@/components/ui/Table";
import { db } from "@/db/client";
import { config } from "@/game/config";
import { type CharacterView, getMyCharacter } from "@/server/game/characters";
import { requireUser } from "@/server/session";
import styles from "../screens.module.css";

const fmt = (n: number) => n.toLocaleString("en-US");

type Row = { stat: string; value: number; cap: number | null; gain: string };

function rowsOf(me: CharacterView): Row[] {
  const { hack, crime, Firewall } = config.STAT_GAIN;
  return [
    { stat: "Firewall", value: me.maxFirewall, cap: null, gain: `+${Firewall} max` },
    { stat: "CPU", value: me.cpu, cap: config.HACK_SKILL_CAP, gain: `+${hack}` },
    { stat: "AntiVirus", value: me.antivirus, cap: config.HACK_SKILL_CAP, gain: `+${hack}` },
    { stat: "Encryption", value: me.encryption, cap: config.HACK_SKILL_CAP, gain: `+${hack}` },
    { stat: "Technical", value: me.technical, cap: config.CRIME_SKILL_CAP, gain: `+${crime}` },
    { stat: "Forensics", value: me.forensics, cap: config.CRIME_SKILL_CAP, gain: `+${crime}` },
    { stat: "Social Engineering", value: me.socialEngineering, cap: config.CRIME_SKILL_CAP, gain: `+${crime}` },
    { stat: "Cryptography", value: me.cryptography, cap: config.CRIME_SKILL_CAP, gain: `+${crime}` },
    { stat: "exp", value: me.exp, cap: null, gain: `+${Math.round(config.STAT_GAIN.expFraction * 100)}% of rank` },
  ];
}

const WEAPONS = ["CPU", "AntiVirus", "Encryption"] as const;

async function Me() {
  const { userId } = await requireUser();
  const me = (await getMyCharacter(db, userId, new Date()))!;
  const noPoints = me.statPoints < 1;

  const columns: Column<Row>[] = [
    { header: "stat", primary: true, cell: (r) => r.stat },
    { header: "value", cell: (r) => (r.cap ? `${fmt(r.value)} / ${r.cap}` : fmt(r.value)) },
    { header: "per point", cell: (r) => r.gain },
    {
      header: "",
      align: "end",
      cell: (r) => (
        <PlayAction action={statPointAction} fields={{ stat: r.stat }} variant="ghost" disabled={noPoints || (r.cap !== null && r.value >= r.cap)}>
          {r.cap !== null && r.value >= r.cap ? "Maxed" : "+1"}
        </PlayAction>
      ),
    },
  ];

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
          <dt>firewall</dt>
          <dd>
            {fmt(me.firewall)} / {fmt(me.maxFirewall)}
          </dd>
          <dt>honour</dt>
          <dd>{me.honour}</dd>
          <dt>kills</dt>
          <dd>{fmt(me.kills)}</dd>
          <dt>bodyguards</dt>
          <dd>
            {me.bodyguards.length} / {config.BODYGUARD_MAX}
          </dd>
        </dl>
      </Panel>

      <Panel title="stats --upgrade" aside={`${me.statPoints} points`}>
        {noPoints && <p className="dim">No stat points. Rank up to earn more.</p>}
        <Table columns={columns} rows={rowsOf(me)} rowKey={(r) => r.stat} empty="No stats." caption="Stats" />
      </Panel>

      <Panel title="weapon --equip" aside={`equipped: ${me.equippedWeapon}`}>
        <div className={styles.actions}>
          {WEAPONS.map((w) => (
            <PlayAction key={w} action={weaponAction} fields={{ weapon: w }} variant={w === me.equippedWeapon ? "primary" : "ghost"} disabled={w === me.equippedWeapon}>
              {w}
            </PlayAction>
          ))}
        </div>
      </Panel>
    </>
  );
}

export default function MePage() {
  return (
    <>
      <h1>~/me</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Me />
      </Suspense>
    </>
  );
}
