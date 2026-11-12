"use client";

import { banUserAction, startSeasonAction } from "@/app/(game)/actions/admin";
import { RefreshForm } from "@/components/game/RefreshForm";
import { Field, Input } from "@/components/ui/Field";

export function StartSeasonForm() {
  return (
    <RefreshForm action={startSeasonAction} submit="Start season" localDateTime="endsAt">
      <Field label="name">
        <Input name="name" maxLength={64} required />
      </Field>
      <Field label="ends at" hint="4 to 12 weeks from now, your local time">
        <Input name="endsAt" type="datetime-local" required />
      </Field>
    </RefreshForm>
  );
}

export function BanForm({ userId }: { userId: string }) {
  return (
    <RefreshForm action={banUserAction} submit="Ban" variant="danger">
      <input type="hidden" name="userId" value={userId} />
      <Field label="reason">
        <Input name="reason" maxLength={200} required />
      </Field>
    </RefreshForm>
  );
}
