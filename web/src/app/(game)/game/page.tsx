import { Panel } from "@/components/ui/Panel";

export default function GameHome() {
  return (
    <>
      <h1>~/home</h1>
      <Panel title="cat ./motd">
        <p className="dim">Shell is up. The real screens get compiled in the next patch. Try not to hack yourself in the meantime.</p>
      </Panel>
    </>
  );
}
