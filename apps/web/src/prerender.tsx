import './zod.ts';
import { prerender } from 'react-dom/static';
import { Root } from './Root.tsx';

/** The home page as HTML, the way it looks before the live numbers arrive. Used by ../prerender.ts. */
export async function home(): Promise<string> {
  // One piece: React would otherwise put big parts at the end and move them with a script, which the security policy blocks.
  const { prelude } = await prerender(<Root />, { progressiveChunkSize: Infinity });
  return new Response(prelude).text();
}
