import type { FieldCode } from '@by/shared';
import type { ZodError } from 'zod';

/** What was typed in one text field. */
export function textOf(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
}

/** The first problem of each field, by field name. */
export function fieldCodes(error: ZodError): Record<string, FieldCode> {
  const codes: Record<string, FieldCode> = {};
  for (const issue of error.issues) codes[String(issue.path[0])] ??= issue.message as FieldCode;
  return codes;
}
