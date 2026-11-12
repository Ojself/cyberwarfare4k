"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { ActionResultLine } from "@/components/ui/ActionResultLine";
import { Button } from "@/components/ui/Button";
import { type RoundLine, revealDelay, roundLines } from "@/game/battle";
import type { ActionResult } from "@/server/errors";
import styles from "./PlayAction.module.css";

type Rounds = "crime" | "attack";
type Played = ActionResult<unknown>;
type Run = { id: number; result: Played };

let runId = 0;

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(reducedQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

function linesOf(kind: Rounds | undefined, result: Played): RoundLine[] {
  if (!kind || !result.ok) return [];
  const { rounds } = (result.data as { outcome: unknown }).outcome as { rounds: Parameters<typeof roundLines>[1] };
  return roundLines(kind, rounds);
}

function RoundLog({ lines, result }: { lines: RoundLine[]; result: Played }) {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
  const [shown, setShown] = useState(1);
  const [skipped, setSkipped] = useState(false);
  const instant = reduced || skipped;
  const done = instant || shown > lines.length;

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setShown((s) => s + 1), revealDelay(lines.length));
    return () => clearInterval(id);
  }, [done, lines.length]);

  return (
    <div className={styles.log}>
      <ol className={styles.lines} onClick={() => setSkipped(true)}>
        {lines.slice(0, instant ? lines.length : shown).map((l, i) => (
          <li key={i} className={l.tone === "ok" ? styles.hit : styles.miss}>
            {l.text}
          </li>
        ))}
      </ol>
      {done ? (
        <ActionResultLine result={result} />
      ) : (
        <Button variant="ghost" onClick={() => setSkipped(true)}>
          skip
        </Button>
      )}
    </div>
  );
}

export function PlayAction({
  action,
  rounds,
  children,
  variant = "primary",
  fields,
  disabled,
}: {
  action: (formData: FormData) => Promise<Played>;
  rounds?: Rounds;
  children: ReactNode;
  variant?: "primary" | "ghost" | "danger";
  fields?: Record<string, string>;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [run, submit, pending] = useActionState<Run | null, FormData>(async (_prev, fd) => ({ id: ++runId, result: await action(fd) }), null);

  // server actions don't revalidate: pull fresh battery, bitcoins and locals
  useEffect(() => {
    if (run) router.refresh();
  }, [run, router]);

  const lines = run ? linesOf(rounds, run.result) : [];
  return (
    <form action={submit} className={styles.play}>
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Button type="submit" variant={variant} disabled={pending || disabled} aria-busy={pending}>
        {pending ? <span className="cursor">{children}</span> : children}
      </Button>
      {run && !pending && (lines.length > 0 ? <RoundLog key={run.id} lines={lines} result={run.result} /> : <ActionResultLine result={run.result} />)}
    </form>
  );
}
