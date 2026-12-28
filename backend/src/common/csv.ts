type Cell = string | number | null | undefined;

// Quotes a cell and stops spreadsheets from running it as a formula.
const toCell = (value: Cell): string => {
  const raw = String(value ?? "");
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(raw) && Number.isNaN(Number(raw)) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

// Writes CSV that Excel opens correctly.
export const toCsv = (rows: Cell[][]): string => `\uFEFF${rows.map((row) => row.map(toCell).join(",")).join("\r\n")}`;
