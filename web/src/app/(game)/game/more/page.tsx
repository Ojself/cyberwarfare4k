import { SignOutButton } from "@/components/auth/AuthForms";
import { Panel } from "@/components/ui/Panel";

export default function More() {
  return (
    <>
      <h1>~/more</h1>
      <Panel title="session --end">
        <SignOutButton />
      </Panel>
    </>
  );
}
