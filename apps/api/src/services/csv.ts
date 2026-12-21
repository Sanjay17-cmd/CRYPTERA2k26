export function neutralizeCsvFormula(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function csvEscape(value: unknown): string {
  return `"${value === null || value === undefined ? "" : String(value).replace(/"/g, '""')}"`;
}
