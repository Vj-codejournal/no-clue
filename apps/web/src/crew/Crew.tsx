import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, isPretend } from '../api/index.ts';
import { keys } from '../api/queries.ts';
import { textOf } from '../forms.ts';
import { s } from '../strings.ts';
import { problemText, useToast } from '../toast.tsx';
import { Button, Skeleton, TextField } from '../ui/index.ts';
import styles from './Crew.module.css';
import { CrewDares } from './CrewDares.tsx';
import { CrewOrders } from './CrewOrders.tsx';
import { CrewFlavours, CrewTrip } from './CrewTrip.tsx';

const TABS = { orders: CrewOrders, dares: CrewDares, trip: CrewTrip, flavours: CrewFlavours };
type Tab = keyof typeof TABS;
const SESSION = [...keys.crew, 'session'] as const;

export default function Crew() {
  const { data: signedIn, isPending } = useQuery({ queryKey: SESSION, queryFn: () => api.admin.signedIn() });
  return (
    <section className={styles['page']}>
      <div className={styles['inner']}>
        {isPending ? <Skeleton height="24rem" label={s.loading} /> : signedIn ? <Room /> : <SignIn />}
      </div>
    </section>
  );
}

function SignIn() {
  const client = useQueryClient();
  const signIn = useMutation({
    mutationFn: (password: string) => api.admin.signIn(password),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.crew }),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = textOf(new FormData(event.currentTarget), 'password');
    if (password) signIn.mutate(password);
  };
  return (
    <form className={styles['signIn']} onSubmit={submit}>
      <h1>{s.crew.title}</h1>
      <TextField label={s.crew.password} name="password" type="password" autoComplete="current-password" required hint={isPretend ? s.pretend.password : undefined} error={signIn.error ? problemText(signIn.error) : undefined} />
      <Button type="submit" size="lg" wide busy={signIn.isPending}>
        {s.crew.signIn}
      </Button>
    </form>
  );
}

function Room() {
  const [tab, setTab] = useState<Tab>('orders');
  const client = useQueryClient();
  const toast = useToast();
  const signOut = useMutation({
    mutationFn: () => api.admin.signOut(),
    onSuccess: () => {
      client.setQueryData(SESSION, false);
      // Nothing the crew saw stays in memory for the next person.
      client.removeQueries({ queryKey: keys.crew, predicate: (query) => query.queryKey[1] !== SESSION[1] });
    },
    onError: (error) => toast(problemText(error)),
  });
  const Panel = TABS[tab];
  return (
    <>
      <div className={styles['top']}>
        <h1>{s.crew.title}</h1>
        <Button tone="quiet" busy={signOut.isPending} onClick={() => signOut.mutate()}>
          {s.crew.signOut}
        </Button>
      </div>
      <nav className={styles['tabs']} aria-label={s.crew.title}>
        {(Object.keys(TABS) as Tab[]).map((name) => (
          <button key={name} type="button" aria-current={name === tab ? 'page' : undefined} onClick={() => setTab(name)}>
            {s.crew.tabs[name]}
          </button>
        ))}
      </nav>
      <Panel />
    </>
  );
}
