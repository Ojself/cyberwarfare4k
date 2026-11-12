"use client";

import { type ReactNode, useActionState } from "react";
import type { ActionResult } from "@/server/errors";
import { ActionResultLine } from "./ActionResultLine";
import { Button } from "./Button";
import styles from "./ActionButton.module.css";

type Action = (formData: FormData) => Promise<ActionResult<unknown>>;

function useAction(action: Action) {
  return useActionState<ActionResult<unknown> | null, FormData>((_prev, fd) => action(fd), null);
}

// bind extra arguments on the server action: action={markReadAction.bind(null, "messages")}
export function ActionButton({
  action,
  children,
  variant = "primary",
  pendingLabel,
}: {
  action: Action;
  children: ReactNode;
  variant?: "primary" | "ghost" | "danger";
  pendingLabel?: string;
}) {
  const [result, run, pending] = useAction(action);
  return (
    <form action={run} className={styles.inline}>
      <Button type="submit" variant={variant} disabled={pending} aria-busy={pending}>
        {pending ? <span className="cursor">{pendingLabel ?? children}</span> : children}
      </Button>
      <ActionResultLine result={result} />
    </form>
  );
}

export function ActionForm({
  action,
  children,
  submit,
  variant = "primary",
}: {
  action: Action;
  children: ReactNode;
  submit: string;
  variant?: "primary" | "ghost" | "danger";
}) {
  const [result, run, pending] = useAction(action);
  return (
    <form action={run} className={styles.form}>
      <fieldset disabled={pending} className={styles.fieldset}>
        {children}
      </fieldset>
      <div className={styles.inline}>
        <Button type="submit" variant={variant} disabled={pending} aria-busy={pending}>
          {pending ? <span className="cursor">{submit}</span> : submit}
        </Button>
        <ActionResultLine result={result} />
      </div>
    </form>
  );
}
