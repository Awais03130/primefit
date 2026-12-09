// Loads a ready-made demo data file into the database in large batches.
// Use it when `npm run seed` is too slow or keeps dropping over a remote connection:
// the full seed sends thousands of single writes, this sends a few dozen batches.
//
//   node seed/import-demo.js [path/to/demo-data.json]
//
// It replaces the foods, exercises and demo collections found in the file.
// It refuses to run if the database already has real (non-demo) users.
import fs from 'node:fs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import '../src/models/index.js';

const file = process.argv[2] || new URL('./demo-data.json', import.meta.url);
const CHUNK = 500;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function retry(label, fn) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= 6) throw err;
      console.log(`[import] ${label}: ${err.code || err.name}, trying again (${attempt}/5)`);
      await sleep(1500 * attempt);
    }
  }
}

async function main() {
  const data = mongoose.mongo.BSON.EJSON.parse(fs.readFileSync(file, 'utf8'), { relaxed: false });
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 30000 });
  const db = mongoose.connection.db;

  const realUsers = await retry('check users', () => db.collection('users').countDocuments({ isDemo: { $ne: true } }));
  if (realUsers > 0) {
    throw new Error(`database has ${realUsers} real users; refusing to replace data`);
  }

  for (const [name, docs] of Object.entries(data)) {
    const col = db.collection(name);
    await retry(`${name} clear`, () => col.deleteMany({}));
    for (let i = 0; i < docs.length; i += CHUNK) {
      const ops = docs.slice(i, i + CHUNK).map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } }));
      await retry(`${name} batch ${i / CHUNK + 1}`, () => col.bulkWrite(ops, { ordered: false }));
    }
    console.log(`[import] ${name}: ${docs.length}`);
  }

  for (const modelName of mongoose.modelNames()) {
    await retry(`${modelName} indexes`, () => mongoose.model(modelName).createIndexes());
  }
  console.log('[import] done. Sign in with owner@primefit.demo, coach@primefit.demo or member1@primefit.demo and the DEMO_PASSWORD used to build the file.');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[import] failed:', err.message || err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
