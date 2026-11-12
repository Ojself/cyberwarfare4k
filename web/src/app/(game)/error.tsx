"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";

export default function GameError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <Panel title="kernel --panic" aside={digest && <span className="dim">{digest}</span>}>
      <p className="err" role="alert">
        Segfault. Something broke on our end.
      </p>
      <Button onClick={() => retry()}>Retry</Button> <ButtonLink href="/game" variant="ghost">
        Home
      </ButtonLink>
    </Panel>
  );
}
