import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./Button.module.css";

type Variant = "primary" | "ghost" | "danger";

export function buttonClass(variant: Variant = "primary", full = false) {
  return [styles.button, styles[variant], full && styles.full].filter(Boolean).join(" ");
}

export function Button({
  variant,
  full,
  className,
  type = "button",
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; full?: boolean }) {
  return <button type={type} className={[buttonClass(variant, full), className].filter(Boolean).join(" ")} {...rest} />;
}

export function ButtonLink({
  variant,
  full,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; full?: boolean }) {
  return <Link className={[buttonClass(variant, full), className].filter(Boolean).join(" ")} {...rest} />;
}
