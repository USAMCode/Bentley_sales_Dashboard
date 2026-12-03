/** Download rows as a CSV file (client-side). */
export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const body = [headers.map(q).join(','), ...rows.map((r) => r.map(q).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
