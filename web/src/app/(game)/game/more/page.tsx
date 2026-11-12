import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/AuthForms";
import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { GameError, requireAdmin } from "@/server/session";
import styles from "../screens.module.css";

async function AdminLink() {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof GameError) return null;
    throw e;
  }
  return (
    <ButtonLink href="/admin" variant="ghost">
      admin/
    </ButtonLink>
  );
}

export default function More() {
  return (
    <>
      <h1>~/more</h1>
      <Panel title="ls">
        <div className={styles.actions}>
          <ButtonLink href="/game/me" variant="ghost">
            me/
          </ButtonLink>
          <ButtonLink href="/game/service" variant="ghost">
            service/
          </ButtonLink>
          <ButtonLink href="/game/ladder" variant="ghost">
            ladder/
          </ButtonLink>
          <Suspense>
            <AdminLink />
          </Suspense>
        </div>
      </Panel>
      <Panel title="session --end">
        <SignOutButton />
      </Panel>
    </>
  );
}
