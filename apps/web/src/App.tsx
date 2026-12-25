import { lazy, Suspense, useEffect, useRef, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { BrowserRouter, MemoryRouter, Outlet, Route, Routes, StaticRouter, useLocation } from 'react-router-dom';
import { isPretend } from './api/index.ts';
import { useCampaign } from './api/queries.ts';
import styles from './App.module.css';
import { Header } from './header/Header.tsx';
import { MilestoneParty } from './header/MilestoneParty.tsx';
import { Footer } from './home/Footer.tsx';
import { Home } from './home/Home.tsx';
import { Lost } from './home/Lost.tsx';
import { s } from './strings.ts';
import { Skeleton } from './ui/index.ts';

const Checkout = lazy(() => import('./checkout/Checkout.tsx'));
const Order = lazy(() => import('./order/Order.tsx'));
const Crew = lazy(() => import('./crew/Crew.tsx'));
// Written out, not isPretend, so the real site's build drops the whole branch.
const DemoControls: ComponentType | null =
  __PRETEND__ ? lazy(() => import('./demo/DemoControls.tsx')) : null;

// The demo page lives at an address it can't change, so it keeps its route in memory.
const Router = ({ children }: { children: ReactNode }) =>
  import.meta.env.SSR ? (
    // While the home page is written at build time there is no address bar.
    <StaticRouter basename={import.meta.env.BASE_URL} location={import.meta.env.BASE_URL}>
      {children}
    </StaticRouter>
  ) : import.meta.env.MODE === 'demo' ? (
    <MemoryRouter>{children}</MemoryRouter>
  ) : (
    <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
  );

export function App() {
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order" element={<Order />} />
          <Route path="crew" element={<Crew />} />
          <Route path="*" element={<Lost />} />
        </Route>
      </Routes>
    </Router>
  );
}

const never = () => () => {};
/** False in the page written at build time and while React takes that page over. */
const useStarted = () => useSyncExternalStore(never, () => true, () => false);

function Layout() {
  const started = useStarted();
  const main = useRef<HTMLElement>(null);
  useArrival(main);
  return (
    <>
      <a className={styles['skip']} href="#main">
        {s.skip}
      </a>
      {isPretend && <p className={styles['pretend']}>{s.pretend.notice}</p>}
      <Header />
      <main id="main" ref={main} tabIndex={-1} className={styles['main']}>
        <Suspense fallback={<div className={styles['wait']}><Skeleton height="60svh" label={s.loading} /></div>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MilestoneParty />
      {DemoControls && started && (
        <Suspense>
          <DemoControls />
        </Suspense>
      )}
    </>
  );
}

/** Going to a page starts at its top, or at the section its address names. */
function useArrival(main: React.RefObject<HTMLElement | null>): void {
  const { hash, key } = useLocation();
  // Until the numbers are in, the sections above the target don't have their real height.
  const { isPending } = useCampaign();
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    // The numbers coming in is not a new arrival.
    if ((hash && isPending) || arrived.current === key) return;
    const opening = arrived.current === null;
    arrived.current = key;
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else if (!opening) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      // Screen readers start reading from the new page, not from the old link.
      main.current?.focus({ preventScroll: true });
    }
  }, [hash, key, main, isPending]);
}
