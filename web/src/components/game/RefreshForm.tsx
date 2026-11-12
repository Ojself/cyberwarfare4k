"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/ui/ActionButton";
import type { ActionResult } from "@/server/errors";

type Action = (formData: FormData) => Promise<ActionResult<unknown>>;

// server actions don't revalidate; pull fresh server data after the action ran
export function RefreshForm({
  action,
  submit,
  variant,
  localDateTime,
  children,
}: {
  action: Action;
  submit: string;
  variant?: "primary" | "ghost" | "danger";
  localDateTime?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const run: Action = async (fd) => {
    if (localDateTime) {
      const d = new Date(String(fd.get(localDateTime) ?? ""));
      fd.set(localDateTime, Number.isNaN(d.getTime()) ? "" : d.toISOString());
    }
    const r = await action(fd);
    router.refresh();
    return r;
  };
  return (
    <ActionForm action={run} submit={submit} variant={variant}>
      {children}
    </ActionForm>
  );
}
