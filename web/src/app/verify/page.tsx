import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { optionalUserId } from "@/server/session";
import styles from "../landing.module.css";

async function Result() {
  if (await optionalUserId()) redirect("/create");
  return (
    <Panel title="verify --email">
      <p>This verification link is invalid or has expired.</p>
      <p className="dim">Sign in to continue, or sign up again to get a fresh link.</p>
      <p>
        <ButtonLink href="/">Back to login</ButtonLink>
      </p>
    </Panel>
  );
}

export default function Verify() {
  return (
    <main className={styles.page}>
      <h1>~/verify</h1>
      <Suspense fallback={<p className="dim cursor">verifying</p>}>
        <Result />
      </Suspense>
    </main>
  );
}
