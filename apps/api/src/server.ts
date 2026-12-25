import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { readConfig } from './config.ts';
import { connectPostgres, openEmbedded } from './db/db.ts';
import { migrate } from './db/migrate.ts';

const config = readConfig(process.env);

const localData = config.dataDir ?? fileURLToPath(new URL('../../../.data/', import.meta.url));
if (!config.databaseUrl) await mkdir(localData, { recursive: true });
const db = config.databaseUrl
  ? connectPostgres(config.databaseUrl, (error) => app.log.error({ err: error }, 'idle database connection lost'))
  : await openEmbedded(localData);

const app = await buildApp({ config, db });
const added = await migrate(db);
if (added.length > 0) app.log.info({ added }, 'database updated');

let closing = false;
async function shutDown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, 'finishing open requests, then stopping');
  // Don't hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref();
  await app.close();
  await db.close();
}
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => void shutDown(signal));

await app.listen({ host: config.host, port: config.port });
if (!config.databaseUrl) app.log.info('no DATABASE_URL, so data is kept in ' + localData);
if (config.adminPasswordGenerated) {
  app.log.info(`crew page password for this run: ${config.adminPassword} (set ADMIN_PASSWORD to choose one)`);
}
