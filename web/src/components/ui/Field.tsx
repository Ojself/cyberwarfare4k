import type { ComponentProps, ReactNode } from "react";
import styles from "./Field.module.css";

// wrapping <label> associates the control without ids, so this stays a server component
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint && !error && <span className={styles.hint}>{hint}</span>}
      {error && <span className={styles.error}>{error}</span>}
    </label>
  );
}

const cx = (c?: string) => [styles.control, c].filter(Boolean).join(" ");

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input className={cx(className)} autoComplete="off" spellCheck={false} {...rest} />;
}

export function Select({ className, ...rest }: ComponentProps<"select">) {
  return <select className={cx(className)} {...rest} />;
}

export function TextArea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={cx(className)} {...rest} />;
}
