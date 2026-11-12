import Link from "next/link";
import { Suspense } from "react";
import { sendMessageAction } from "@/app/(game)/actions/social";
import { InboxLive } from "@/components/game/InboxLive";
import { RefreshForm } from "@/components/game/RefreshForm";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, TextArea } from "@/components/ui/Field";
import { Panel } from "@/components/ui/Panel";
import { Tabs } from "@/components/ui/Tabs";
import { db } from "@/db/client";
import { getMyCharacter } from "@/server/game/characters";
import { inbox, notifications, unreadCounts } from "@/server/game/social";
import { requireUser } from "@/server/session";
import styles from "./inbox.module.css";

const when = (d: Date) => d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const hacker = (name: string) => (
  <Link href={`/game/hacker/${encodeURIComponent(name)}`} className="who">
    {name}
  </Link>
);

async function Inbox({ searchParams }: { searchParams: Promise<{ tab?: string; to?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "notifications" ? "notifications" : "messages";
  const { userId } = await requireUser();
  const me = (await getMyCharacter(db, userId, new Date()))!;
  const counts = await unreadCounts(db, me.id);

  return (
    <>
      <Tabs
        label="Inbox"
        active={`/game/inbox?tab=${tab}`}
        items={[
          { href: "/game/inbox?tab=messages", label: "messages", count: counts.messages },
          { href: "/game/inbox?tab=notifications", label: "notifications", count: counts.notifications },
        ]}
      />
      <InboxLive kind={tab} />
      {tab === "messages" ? <Messages characterId={me.id} to={sp.to} /> : <Notifications characterId={me.id} />}
    </>
  );
}

async function Messages({ characterId, to }: { characterId: string; to?: string }) {
  const { received, sent } = await inbox(db, characterId);
  return (
    <>
      <Panel title="compose">
        <RefreshForm action={sendMessageAction} submit="Send">
          <Field label="to">
            <Input name="toName" defaultValue={to ?? ""} maxLength={32} required />
          </Field>
          <Field label="message" hint="Up to 2000 characters">
            <TextArea name="body" rows={4} maxLength={2000} required />
          </Field>
        </RefreshForm>
      </Panel>
      <Panel title="received" aside={`${received.length}`}>
        {received.length === 0 && <p className="dim">No messages. Nobody loves you.</p>}
        <ol className={styles.list}>
          {received.map((m) => (
            <li key={m.id} className={styles.item}>
              <p className={styles.meta}>
                {hacker(m.from)} <span className="dim">{when(m.createdAt)}</span> {!m.readAt && <Badge tone="info">NEW</Badge>}{" "}
                <Link href={`/game/inbox?tab=messages&to=${encodeURIComponent(m.from)}`} className="dim">
                  reply
                </Link>
              </p>
              <p className={styles.body}>{m.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title="sent" aside={`${sent.length}`}>
        {sent.length === 0 && <p className="dim">Nothing sent.</p>}
        <ol className={styles.list}>
          {sent.map((m) => (
            <li key={m.id} className={styles.item}>
              <p className={styles.meta}>
                to {hacker(m.to)} <span className="dim">{when(m.createdAt)}</span>
              </p>
              <p className={styles.body}>{m.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}

async function Notifications({ characterId }: { characterId: string }) {
  const rows = await notifications(db, characterId);
  return (
    <Panel title="notifications" aside={`${rows.length}`}>
      {rows.length === 0 && <p className="dim">All quiet.</p>}
      <ol className={styles.list}>
        {rows.map((n) => (
          <li key={n.id} className={styles.item}>
            <p className={styles.meta}>
              <span className="dim">{when(n.createdAt)}</span> {!n.readAt && <Badge tone="info">NEW</Badge>}
            </p>
            <p className={styles.body}>{n.text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export default function InboxPage({ searchParams }: PageProps<"/game/inbox">) {
  return (
    <>
      <h1>~/inbox</h1>
      <Suspense fallback={<p className="dim cursor">loading</p>}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </>
  );
}
