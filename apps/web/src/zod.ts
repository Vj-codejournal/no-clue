import { z } from 'zod';

// Zod can speed itself up by writing code at run time. The site's security
// policy forbids that, and the forms here are far too small to need it.
z.config({ jitless: true });
