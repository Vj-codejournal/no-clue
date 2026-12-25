import { ApiError, verifySchema, type FieldCode } from '@by/shared';
import { useRef, useState, type FormEvent } from 'react';
import { useVerify } from '../api/queries.ts';
import { s } from '../strings.ts';
import { problemText } from '../toast.tsx';
import { Button, TextField } from '../ui/index.ts';
import { fieldCodes, textOf } from '../forms.ts';
import styles from './Dares.module.css';

/** Order number and phone. Used by the dare box and by "find my order". */
export function VerifyForm({ submit }: { submit: string }) {
  const verify = useVerify();
  const [codes, setCodes] = useState<Record<string, FieldCode>>({});
  const form = useRef<HTMLFormElement>(null);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = { orderNumber: textOf(data, 'orderNumber'), phone: textOf(data, 'phone') };
    const checked = verifySchema.safeParse(input);
    const found = checked.success ? {} : fieldCodes(checked.error);
    setCodes(found);
    const first = Object.keys(found)[0];
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    else verify.mutate(input);
  };
  const problem = verify.error && (verify.error instanceof ApiError && verify.error.code === 'not_found' ? s.dares.notFound : problemText(verify.error));
  return (
    <form ref={form} className={styles['form']} onSubmit={onSubmit} noValidate>
      <TextField
        label={s.dares.orderNumber}
        name="orderNumber"
        placeholder="NK-7F3K9Q"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        error={codes['orderNumber'] && s.fields[codes['orderNumber']]}
      />
      <TextField
        label={s.dares.phone}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={20}
        error={codes['phone'] && s.fields[codes['phone']]}
      />
      <p className={styles['problem']} role="alert">
        {problem}
      </p>
      <Button type="submit" size="lg" wide busy={verify.isPending}>
        {submit}
      </Button>
    </form>
  );
}
