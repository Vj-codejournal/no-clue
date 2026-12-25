import './zod.ts';
import './styles/base.css';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { Root } from './Root.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root');

// React listens to every event there is. One of them, animationiteration, comes
// each time a loop starts over. With this many small loops that woke the page
// some 50 times a second for nothing, so React doesn't get to listen to it.
const listen = root.addEventListener.bind(root);
root.addEventListener = (type: string, ...rest: [EventListenerOrEventListenerObject, (AddEventListenerOptions | boolean)?]) => {
  if (type !== 'animationiteration') listen(type, ...rest);
};

// The home page arrives already written (see prerender.ts), every other page is empty.
if (root.firstElementChild) hydrateRoot(root, <Root />);
else createRoot(root).render(<Root />);
