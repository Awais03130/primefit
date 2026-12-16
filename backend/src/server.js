import mongoose from 'mongoose';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { runMaintenance } from './services/maintenance.js';

async function main() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });
  console.log('[db] connected');
  await runMaintenance();
  const app = createApp();
  app.listen(env.port, () => console.log(`[api] listening on port ${env.port}`));
}

main().catch((e) => {
  console.error('[startup] failed:', e.message);
  process.exit(1);
});
