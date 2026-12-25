import { DARE_STATUSES, type AdminDare, type ReviewDare } from '@by/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/index.ts';
import { keys, useCampaign } from '../api/queries.ts';
import { textOf } from '../forms.ts';
import { dateTime, s } from '../strings.ts';
import { problemText } from '../toast.tsx';
import { Button, SelectField, Skeleton } from '../ui/index.ts';
import styles from './Crew.module.css';
import { Pager } from './Pager.tsx';
import { useCrewAction } from './useCrewAction.ts';

export function CrewDares() {
  const [status, setStatus] = useState<string>('pending');
  const [page, setPage] = useState(1);
  const { data, error } = useQuery({
    queryKey: [...keys.crew, 'dares', { status, page }],
    queryFn: () => api.admin.dares({ status, page }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  return (
    <>
      <div className={styles['filters']}>
        <SelectField label={s.crew.status} value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          {DARE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {s.crew.dareStatus[value]}
            </option>
          ))}
          <option value="">{s.crew.everyStatus}</option>
        </SelectField>
      </div>
      {error && <p role="alert">{problemText(error)}</p>}
      {!data && !error && <Skeleton height="14rem" label={s.loading} />}
      {data && (
        <>
          {data.rows.length === 0 && <p>{s.crew.noDares}</p>}
          <ul className={styles['rows']}>
            {data.rows.map((dare) => (
              <DareRow key={`${dare.id}${dare.status}${dare.became}`} dare={dare} />
            ))}
          </ul>
          <Pager {...data} onPage={setPage} />
        </>
      )}
    </>
  );
}

const decisionOf = (dare: AdminDare): string =>
  dare.milestone ? `milestone:${dare.milestone}` : dare.stopId ? `event:${dare.stopId}` : dare.status === 'rejected' ? 'reject' : 'approve';

function toReview(choice: string): ReviewDare {
  const [kind, value = ''] = choice.split(':');
  if (kind === 'milestone') return { decision: 'milestone', milestone: Number(value) };
  if (kind === 'event') return { decision: 'event', stopId: value };
  return { decision: kind === 'reject' ? 'reject' : 'approve' };
}

function DareRow({ dare }: { dare: AdminDare }) {
  const { data: campaign } = useCampaign();
  const review = useCrewAction((choice: string) => api.admin.reviewDare(dare.id, toReview(choice)));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    review.mutate(textOf(new FormData(event.currentTarget), 'choice'));
  };
  return (
    <li className={styles['row']}>
      <div>
        <h2>{dare.text}</h2>
        <p>
          <span className={styles['tag']} data-tone={dare.status}>
            {s.crew.dareStatus[dare.status]}
          </span>{' '}
          {s.dares.by(dare.by)}
          {dare.orderNumber && ` (${dare.orderNumber})`}, <time dateTime={dare.createdAt}>{dateTime(dare.createdAt)}</time>
        </p>
      </div>
      <form className={styles['decide']} onSubmit={submit}>
        <SelectField label={s.crew.decide} name="choice" defaultValue={decisionOf(dare)}>
          <option value="approve">{s.crew.approve}</option>
          {campaign?.milestones.map((m) => (
            <option key={m.target} value={`milestone:${m.target}`}>
              {s.crew.asMilestone(m.target, m.reward)}
            </option>
          ))}
          {campaign?.stops.map((stop) => (
            <option key={stop.id} value={`event:${stop.id}`}>
              {s.crew.asEvent(stop.name)}
            </option>
          ))}
          <option value="reject">{s.crew.reject}</option>
        </SelectField>
        <Button type="submit" busy={review.isPending}>
          {s.crew.save}
        </Button>
      </form>
    </li>
  );
}
