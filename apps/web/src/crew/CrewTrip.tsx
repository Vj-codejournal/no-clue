import { tripOf, updateStopSchema, type Stop } from '@by/shared';
import { useState, type FormEvent } from 'react';
import { api } from '../api/index.ts';
import { useCampaign } from '../api/queries.ts';
import { fieldCodes } from '../forms.ts';
import { s } from '../strings.ts';
import { Button, SelectField, Skeleton, TextField } from '../ui/index.ts';
import styles from './Crew.module.css';
import { useCrewAction } from './useCrewAction.ts';

export function CrewTrip() {
  const { data: campaign } = useCampaign();
  const move = useCrewAction((stopId: string) => api.admin.setCurrentStop(stopId));
  const [editing, setEditing] = useState<string | null>(null);
  if (!campaign) return <Skeleton height="20rem" label={s.loading} />;
  const { next, current } = tripOf(campaign);
  const stop = campaign.stops.find((x) => x.id === editing) ?? next ?? current;
  return (
    <div className={styles['two']}>
      <div className={styles['block']}>
        <SelectField label={s.crew.currentStop} value={campaign.currentStopId} disabled={move.isPending} onChange={(e) => move.mutate(e.target.value)}>
          {campaign.stops.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </SelectField>
        {next && (
          <Button size="lg" wide busy={move.isPending} onClick={() => move.mutate(next.id)}>
            {s.crew.moveNext(next.name)}
          </Button>
        )}
      </div>
      <div className={styles['block']}>
        <SelectField label={s.crew.editStop} value={stop?.id} onChange={(e) => setEditing(e.target.value)}>
          {campaign.stops.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </SelectField>
        {stop && <StopForm key={stop.id} stop={stop} />}
      </div>
    </div>
  );
}

function StopForm({ stop }: { stop: Stop }) {
  const save = useCrewAction((input: { date: string; happening: string }) => api.admin.updateStop(stop.id, input));
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const checked = updateStopSchema.safeParse({ date: data.get('date'), happening: data.get('happening') });
    if (checked.success) save.mutate(checked.data);
    const codes = checked.success ? {} : fieldCodes(checked.error);
    setErrors(Object.fromEntries(Object.entries(codes).map(([field, code]) => [field, s.fields[code]])));
  };
  return (
    <form className={styles['stop']} onSubmit={submit} noValidate>
      <TextField label={s.crew.date} name="date" type="date" defaultValue={stop.date} error={errors['date']} />
      <TextField label={s.crew.happening} name="happening" maxLength={120} defaultValue={stop.happening} error={errors['happening']} />
      <Button type="submit" busy={save.isPending}>
        {s.crew.save}
      </Button>
    </form>
  );
}

export function CrewFlavours() {
  const { data: campaign } = useCampaign();
  const set = useCrewAction(({ id, soldOut }: { id: string; soldOut: boolean }) => api.admin.setSoldOut(id, soldOut));
  if (!campaign) return <Skeleton height="14rem" label={s.loading} />;
  return (
    <ul className={styles['rows']}>
      {campaign.products.map((p) => (
        <li key={p.id} className={styles['row']}>
          <h2>
            {p.name}{' '}
            <span className={styles['tag']} data-tone={p.soldOut ? 'cancelled' : 'approved'}>
              {p.soldOut ? s.crew.soldOut : s.crew.onSale}
            </span>
          </h2>
          <div className={styles['rowActions']}>
            <Button
              tone={p.soldOut ? 'lime' : 'paper'}
              busy={set.isPending && set.variables.id === p.id}
              onClick={() => set.mutate({ id: p.id, soldOut: !p.soldOut })}
            >
              {p.soldOut ? s.crew.markOnSale : s.crew.markSoldOut}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
