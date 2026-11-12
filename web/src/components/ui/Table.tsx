import type { ReactNode } from "react";
import styles from "./Table.module.css";

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "end";
  primary?: boolean;
};

export function Table<T>({
  columns,
  rows,
  rowKey,
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty: string;
  caption?: string;
}) {
  if (rows.length === 0) return <p className={styles.empty}>{empty}</p>;
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col" className={c.align === "end" ? styles.end : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c, i) => (
                <td
                  key={i}
                  data-label={c.primary || !c.header ? undefined : c.header}
                  className={[c.primary && styles.primary, c.align === "end" && styles.end].filter(Boolean).join(" ") || undefined}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
