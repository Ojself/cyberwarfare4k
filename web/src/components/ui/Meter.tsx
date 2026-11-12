import styles from "./Meter.module.css";

// ASCII gauge: [████████░░] 82%
export function Meter({
  label,
  value,
  max,
  cells = 10,
  display,
}: {
  label: string;
  value: number;
  max: number;
  cells?: number;
  display?: string;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const filled = Math.round(ratio * cells);
  const tone = ratio <= 0.25 ? styles.critical : ratio <= 0.5 ? styles.low : styles.good;
  const text = display ?? `${Math.round(ratio * 100)}%`;
  return (
    <span
      className={`${styles.meter} ${tone}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={text}
    >
      <span className={styles.label} aria-hidden>
        {label}
      </span>
      <span className={styles.bar} aria-hidden>
        [<span className={styles.fill}>{"█".repeat(filled)}</span>
        <span className={styles.empty}>{"░".repeat(cells - filled)}</span>]
      </span>
      <span className={styles.value} aria-hidden>
        {text}
      </span>
    </span>
  );
}
