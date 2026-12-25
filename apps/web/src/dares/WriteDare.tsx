import { cleanLine, DARE_MAX_LENGTH, visibleLength } from '@by/shared';
import { useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useSendDare } from '../api/queries.ts';
import { jelly } from '../art/jelly.ts';
import { s } from '../strings.ts';
import { problemText } from '../toast.tsx';
import { Button } from '../ui/index.ts';
import styles from './WriteDare.module.css';

export function WriteDare({ daresLeft, onSent }: { daresLeft: number; onSent: () => void }) {
  const [text, setText] = useState('');
  const [rolls, setRolls] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const send = useSendDare();
  const used = visibleLength(cleanLine(text));
  const left = DARE_MAX_LENGTH - used;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (used === 0) field.current?.focus();
    else if (left >= 0) send.mutate(cleanLine(text), { onSuccess: onSent });
  };
  const roll = () => {
    const ideas = s.dares.ideas;
    // Steps through the list from a random start, so the same idea never comes twice in a row.
    const start = rolls === 0 ? Math.floor(Math.random() * ideas.length) : rolls;
    setRolls(start + 1);
    setText(ideas[start % ideas.length] ?? '');
  };
  return (
    <form className={styles['form']} onSubmit={submit}>
      <label htmlFor={id}>{s.dares.writeLabel}</label>
      <div className={styles['bubble']}>
        <textarea
          ref={field}
          id={id}
          rows={3}
          value={text}
          placeholder={s.dares.placeholder}
          enterKeyHint="send"
          aria-describedby={`${id}-left`}
          aria-invalid={left < 0 || undefined}
          onChange={(event) => setText(event.target.value.replace(/\n/g, ' '))}
          onKeyDown={(event) => {
            // A dare is one line, so Enter sends it. Not while a Hindi keyboard is still composing.
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) submit(event);
          }}
        />
        <span className={styles['meter']} aria-hidden="true" style={{ '--used': Math.min(1, used / DARE_MAX_LENGTH) } as CSSProperties} data-over={left < 0 || undefined}>
          <i />
        </span>
      </div>
      <p id={`${id}-left`} className={styles['left']} data-over={left < 0 || undefined}>
        {left >= 0 ? s.dares.left(left) : s.dares.over(-left)}
        <span>{s.dares.daresLeft(daresLeft)}</span>
      </p>
      <p className={styles['problem']} role="alert">
        {send.error && problemText(send.error)}
      </p>
      <div className={styles['actions']}>
        <Button type="button" tone="paper" onClick={roll}>
          <span className={styles['idea']}>
            <img key={rolls} src={jelly.dice} alt="" width={160} height={179} />
            {s.dares.idea}
          </span>
        </Button>
        <Button type="submit" size="lg" busy={send.isPending} disabled={left < 0}>
          {s.dares.send}
        </Button>
      </div>
    </form>
  );
}
