"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ActionResultLine } from "@/components/ui/ActionResultLine";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Panel } from "@/components/ui/Panel";
import { authClient } from "@/lib/auth-client";
import styles from "./AuthForms.module.css";

type Line = { ok: boolean; message: string } | null;

function useSubmit(run: (fd: FormData) => Promise<Line>) {
  const [line, setLine] = useState<Line>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    try {
      setLine(await run(new FormData(e.currentTarget)));
    } catch {
      setLine({ ok: false, message: "Connection lost. Try again." });
    } finally {
      setPending(false);
    }
  }
  return { line, pending, onSubmit };
}

export function SignInForm() {
  const router = useRouter();
  const { line, pending, onSubmit } = useSubmit(async (fd) => {
    const { error } = await authClient.signIn.email({
      email: String(fd.get("email")),
      password: String(fd.get("password")),
    });
    if (error) {
      return {
        ok: false,
        message: error.status === 403 ? "Email not verified. Check your inbox for the link." : "Wrong email or password",
      };
    }
    router.push("/game");
    return { ok: true, message: "Access granted" };
  });
  return (
    <Panel title="ssh --login">
      <form onSubmit={onSubmit} className={styles.form}>
        <fieldset disabled={pending} className={styles.fieldset}>
          <Field label="email">
            <Input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="password">
            <Input name="password" type="password" required autoComplete="current-password" />
          </Field>
        </fieldset>
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? <span className="cursor">Sign in</span> : "Sign in"}
        </Button>
        <ActionResultLine result={line} />
      </form>
    </Panel>
  );
}

export function SignUpForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { line, pending, onSubmit } = useSubmit(async (fd) => {
    const email = String(fd.get("email"));
    const { error } = await authClient.signUp.email({
      email,
      password: String(fd.get("password")),
      name: email.split("@")[0],
      callbackURL: "/verify",
    });
    if (error) return { ok: false, message: error.message ?? "Could not create account" };
    setSentTo(email);
    return null;
  });

  if (sentTo) {
    return (
      <Panel title="mail --status">
        <p className={styles.sent}>Check your email</p>
        <p className="dim">
          We sent a verification link to <span className="who">{sentTo}</span>. Open it to jack in.
        </p>
      </Panel>
    );
  }
  return (
    <Panel title="useradd --new">
      <form onSubmit={onSubmit} className={styles.form}>
        <fieldset disabled={pending} className={styles.fieldset}>
          <Field label="email">
            <Input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="password" hint="At least 10 characters">
            <Input name="password" type="password" required minLength={10} autoComplete="new-password" />
          </Field>
        </fieldset>
        <Button type="submit" variant="ghost" disabled={pending} aria-busy={pending}>
          {pending ? <span className="cursor">Sign up</span> : "Sign up"}
        </Button>
        <ActionResultLine result={line} />
      </form>
    </Panel>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="danger"
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
