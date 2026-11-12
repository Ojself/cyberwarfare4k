import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { endSeasonAction, unbanUserAction } from "@/app/(game)/actions/admin";
import { ConfirmAction } from "@/components/game/ConfirmAction";
import { PlayAction } from "@/components/game/PlayAction";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Panel } from "@/components/ui/Panel";
import { db } from "@/db/client";
import { altFlags, searchUsers } from "@/server/admin";
import { getActiveSeason } from "@/server/game/seasons";
import { GameError, requireAdmin } from "@/server/session";
import { BanForm, StartSeasonForm } from "./AdminForms";
import styles from "./admin.module.css";

const stamp = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

async function Admin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof GameError) notFound();
    throw e;
  }
  const { q = "" } = await searchParams;
  const [season, groups, hits] = await Promise.all([getActiveSeason(db), altFlags(db), searchUsers(db, q)]);

  return (
    <>
      <Panel title="season">
        {season ? (
          <>
            <dl className={styles.facts}>
              <dt>name</dt>
              <dd>{season.name}</dd>
              <dt>started</dt>
              <dd>{stamp(season.startsAt)}</dd>
              <dt>ends</dt>
              <dd>{stamp(season.endsAt)}</dd>
            </dl>
            <ConfirmAction action={endSeasonAction} prompt={`End "${season.name}" now? Players lose access until a new season starts.`} confirm="Confirm end season">
              End season
            </ConfirmAction>
          </>
        ) : (
          <>
            <p className="dim">No season is running.</p>
            <StartSeasonForm />
          </>
        )}
      </Panel>

      <Panel title="alt-flags" aside={`${groups.length} shared ip`}>
        {groups.length === 0 && <p className="dim">No shared signup addresses.</p>}
        {groups.map((g) => (
          <div key={g.ip}>
            <p className="warn">{g.ip || "(unknown ip)"}</p>
            <ul className={styles.list}>
              {g.users.map((u) => (
                <li key={u.userId}>
                  {u.characterName ?? "(no character)"} <span className="dim">{u.email}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>

      <Panel title="users --search">
        <form method="get" className={styles.search}>
          <Field label="email or hacker name">
            <Input name="q" defaultValue={q} />
          </Field>
          <Button type="submit">Search</Button>
        </form>
        {q.trim() && hits.length === 0 && <p className="dim">No matches.</p>}
        <ul className={styles.hits}>
          {hits.map((u) => (
            <li key={u.userId} className={styles.hit}>
              <p>
                {u.characterName ?? "(no character)"} <span className="dim">{u.email}</span> {u.banned && <Badge tone="danger">BANNED</Badge>}
              </p>
              {u.banned ? (
                <>
                  <p className="dim">{u.banReason}</p>
                  <PlayAction action={unbanUserAction} fields={{ userId: u.userId }} variant="ghost">
                    Unban
                  </PlayAction>
                </>
              ) : (
                <BanForm userId={u.userId} />
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <main className={styles.page}>
      <h1>~/admin</h1>
      <Link href="/game/more" className="dim">
        back to game
      </Link>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
