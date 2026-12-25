/**
 * One CSV cell. Text that starts like a formula gets a quote mark in front, so
 * a buyer can't make a spreadsheet run something by typing "=..." as a name.
 */
const cell = (value: string | number): string => {
  const text = String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export const csvLine = (values: (string | number)[]): string => `${values.map(cell).join(',')}\r\n`;
