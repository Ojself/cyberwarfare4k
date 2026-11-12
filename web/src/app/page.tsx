import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm, SignUpForm } from "@/components/auth/AuthForms";
import { Panel } from "@/components/ui/Panel";
import { optionalUserId } from "@/server/session";
import styles from "./landing.module.css";

async function Gate() {
  if (await optionalUserId()) redirect("/game");
  return null;
}

export default function Home() {
  return (
    <main className={styles.page}>
      <Suspense>
        <Gate />
      </Suspense>
      <h1>CyberhackerWarfare4000</h1>
      <Panel title="cat ./README">
        <p>
          A season-long hacker war with your friends. Pull crimes, scam the weak, rob the careless, and climb the
          ladder before someone shuts you down.
        </p>
        <p className="dim">Die and you start over from nothing. Nobody is coming to help.</p>
      </Panel>
      <div className={styles.forms}>
        <SignInForm />
        <SignUpForm />
      </div>
    </main>
  );
}
