import type { ActionResult } from "@/server/errors";
import styles from "./ActionResultLine.module.css";

export function ActionResultLine({ result }: { result: Pick<ActionResult<unknown>, "ok" | "message"> | null }) {
  return (
    <p role="status" aria-live="polite">
      {result && (
        <span key={result.message} className={`${styles.line} ${result.ok ? styles.ok : styles.err}`}>
          {result.message}
        </span>
      )}
    </p>
  );
}
