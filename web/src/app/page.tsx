import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";

export default function Home() {
  return (
    <main style={{ display: "grid", gap: "var(--space-5)", maxWidth: "40rem", padding: "var(--space-6) var(--gutter)" }}>
      <h1>CyberhackerWarfare4000</h1>
      <Panel title="cat ./README">
        <p className="dim cursor">Login screen not compiled yet</p>
      </Panel>
      <ButtonLink href="/game">Enter the shell</ButtonLink>
    </main>
  );
}
