"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useActionState, useState } from "react";
import { ActionResultLine } from "@/components/ui/ActionResultLine";
import { Button } from "@/components/ui/Button";
import type { ActionResult } from "@/server/errors";
import styles from "./ConfirmAction.module.css";

export function ConfirmAction({
  action,
  children,
  prompt,
  confirm,
  disabled,
}: {
  action: (formData: FormData) => Promise<ActionResult<unknown>>;
  children: ReactNode;
  prompt: string;
  confirm: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [result, run, pending] = useActionState<ActionResult<unknown> | null, FormData>(async (_p, fd) => {
    const r = await action(fd);
    router.refresh();
    return r;
  }, null);
  // armed only until the next result arrives
  const [armedFor, setArmedFor] = useState<ActionResult<unknown> | null | undefined>(undefined);
  const armed = armedFor !== undefined && armedFor === result;

  return (
    <div className={styles.wrap}>
      {armed ? (
        <form action={run} className={styles.confirm}>
          <p className="warn" role="alert">
            {prompt}
          </p>
          <div className={styles.row}>
            <Button type="submit" variant="danger" disabled={pending} aria-busy={pending}>
              {pending ? <span className="cursor">{confirm}</span> : confirm}
            </Button>
            <Button variant="ghost" onClick={() => setArmedFor(undefined)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="danger" onClick={() => setArmedFor(result)} disabled={disabled}>
          {children}
        </Button>
      )}
      <ActionResultLine result={result} />
    </div>
  );
}
