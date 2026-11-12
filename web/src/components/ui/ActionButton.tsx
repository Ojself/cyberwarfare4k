"use client";

import { type ReactNode, useActionState, useLayoutEffect, useRef } from "react";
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
  const formRef = useRef<HTMLFormElement>(null);
  const typed = useRef<[string, string][]>([]);
  const [result, run, pending] = useActionState<ActionResult<unknown> | null, FormData>((_prev, fd) => {
    typed.current = [...fd.entries()].filter((e): e is [string, string] => typeof e[1] === "string");
    return action(fd);
  }, null);

  // React 19 resets uncontrolled fields after every action; put back what was typed when it failed.
  // Passwords are left cleared on purpose.
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form || !result || result.ok) return;
    for (const [name, value] of typed.current) {
      const el = form.elements.namedItem(name);
      if (el instanceof RadioNodeList) continue;
      if ((el instanceof HTMLInputElement && el.type !== "password" && el.type !== "file") || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        el.value = value;
      }
    }
  }, [result]);

  return (
    <form ref={formRef} action={run} className={styles.form}>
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
