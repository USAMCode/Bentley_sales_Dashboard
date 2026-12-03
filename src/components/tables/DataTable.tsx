import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

export interface Column<T> {
  key: string; header: ReactNode; render: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right'; sort?: (row: T) => number | string; footer?: ReactNode; nowrap?: boolean; width?: string | number;
}
interface Props<T> {
  columns: Column<T>[]; rows: T[]; rowKey: (row: T, index: number) => string | number; caption: string;
  rowClass?: (row: T) => string; dense?: boolean; pageSize?: number; maxHeight?: number | string; empty?: ReactNode;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
}

/** Sortable table with optional incremental paging ("Show all"), sticky header and a footer row. */
export function DataTable<T>({ columns, rows, rowKey, caption, rowClass, dense = true, pageSize, maxHeight, empty, defaultSort }: Props<T>) {
  const [sort, setSort] = useState(defaultSort ?? null);
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sort || !sort) return rows;
    const get = col.sort; const dir = sort.dir === 'asc' ? 1 : -1;
    return rows.slice().sort((a, b) => { const x = get(a); const y = get(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir; });
  }, [rows, sort, columns]);
  const shown = pageSize && !all ? sorted.slice(0, pageSize) : sorted;
  const hasFooter = columns.some((c) => c.footer !== undefined);

  const toggle = (key: string) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));

  return (
    <div>
      <div className="overflow-x-auto" style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined} tabIndex={0} role="region" aria-label={caption}>
        <table className={`tbl ${dense ? 'tbl--sm' : ''}`}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} scope="col" className={c.align === 'right' ? 'r' : ''} style={c.width ? { width: c.width } : undefined}
                    aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : c.sort ? 'none' : undefined}>
                    {c.sort ? (
                      <button type="button" className="sortbtn" onClick={() => toggle(c.key)}>
                        {c.header}
                        {active ? (sort!.dir === 'asc' ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />) : <ChevronsUpDown size={11} className="opacity-40" aria-hidden="true" />}
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr key={rowKey(row, i)} className={rowClass?.(row)}>
                {columns.map((c) => <td key={c.key} className={`${c.align === 'right' ? 'r num' : ''} ${c.nowrap ? 'whitespace-nowrap' : ''}`}>{c.render(row, i)}</td>)}
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={columns.length} className="muted py-4 text-center">{empty ?? 'No rows match the current filters.'}</td></tr>}
          </tbody>
          {hasFooter && <tfoot><tr>{columns.map((c) => <td key={c.key} className={c.align === 'right' ? 'r num' : ''}>{c.footer}</td>)}</tr></tfoot>}
        </table>
      </div>
      {pageSize && sorted.length > pageSize && !all && (
        <div className="mt-2 flex justify-center"><button type="button" className="btn" onClick={() => setAll(true)}>Show all {sorted.length}</button></div>
      )}
    </div>
  );
}

/** Column helper for right-aligned numeric columns. */
export const numCol = <T,>(key: string, header: ReactNode, render: (r: T, i: number) => ReactNode, sort?: (r: T) => number | string, footer?: ReactNode): Column<T> =>
  ({ key, header, render, align: 'right', sort, footer });
