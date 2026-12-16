#!/usr/bin/env node
// Runs MyPrimeFit's n8n on this computer with one command, from the project folder:
//
//   node infra/n8n-local/start.mjs
//
// First run: installs n8n, creates infra/n8n-local/.env, imports workflows 01-06 and the
// Gmail login, and switches the workflows on. Later runs start in a few seconds.
// n8n then runs at http://localhost:5678 until you press Ctrl+C.
//
// It talks to the live API (https://api.myprimefit.online) by default. The live site never has
// to reach this computer: workflow 06 asks the API for approved messages every minute.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workflowsDir = path.join(here, '..', 'n8n-workflows');
const dataDir = path.join(here, '.n8n');
const envFile = path.join(here, '.env');
const n8nBin = path.join(here, 'node_modules', 'n8n', 'bin', 'n8n');
// Workflows 07-09 belong to the support hub (Chatwoot and WhatsApp) and need a server.
const WORKFLOWS = ['01-nightly-jobs.json', '02-weekly-checkin.json', '03-at-risk-alert.json', '04-renewal-reminder.json', '05-weekly-progress-report.json', '06-outreach-send.json'];
const EMAIL_WORKFLOWS = new Set(WORKFLOWS.slice(1));

const say = (msg) => console.log(`\n[MyPrimeFit] ${msg}`);
const fail = (msg) => {
  console.error(`\n[MyPrimeFit] ${msg}\n`);
  process.exit(1);
};

function readEnv() {
  const out = {};
  if (!existsSync(envFile)) return out;
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#')) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

function firstRunEnv() {
  if (existsSync(envFile)) return false;
  const example = readFileSync(path.join(here, '.env.example'), 'utf8');
  const key = randomBytes(24).toString('hex');
  writeFileSync(envFile, example.replace(/^PRIMEFIT_API_KEY=.*$/m, `PRIMEFIT_API_KEY=${key}`), { mode: 0o600 });
  return true;
}

function n8n(args, env, { quiet = false } = {}) {
  const r = spawnSync(process.execPath, [n8nBin, ...args], { env, cwd: here, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' });
  if (r.status !== 0 && quiet) process.stderr.write(`${r.stdout || ''}${r.stderr || ''}`);
  return r.status === 0;
}

const fingerprint = (parts) => createHash('sha256').update(parts.join('\n')).digest('hex');
const marker = (name) => path.join(dataDir, `primefit-${name}.sha`);
const changed = (name, sum) => !existsSync(marker(name)) || readFileSync(marker(name), 'utf8') !== sum;

function main() {
  // 1. Install n8n the first time.
  if (!existsSync(n8nBin)) {
    say('Installing n8n. The first time takes a few minutes.');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const r = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: here, stdio: 'inherit', shell: process.platform === 'win32' });
    if (r.status !== 0 || !existsSync(n8nBin)) fail('npm install did not finish. Check your internet connection and run the command again.');
  }

  // 2. Settings. .env holds the two secrets; everything else has a working default.
  const created = firstRunEnv();
  const file = readEnv();
  mkdirSync(dataDir, { recursive: true });
  const env = {
    ...process.env,
    N8N_USER_FOLDER: dataDir,
    N8N_PORT: file.N8N_PORT || '5678',
    N8N_HOST: 'localhost',
    // Only this computer can open the editor.
    N8N_LISTEN_ADDRESS: file.N8N_LISTEN_ADDRESS || '127.0.0.1',
    N8N_PROTOCOL: 'http',
    N8N_SECURE_COOKIE: 'false',
    GENERIC_TIMEZONE: 'Asia/Karachi',
    TZ: 'Asia/Karachi',
    N8N_PERSONALIZATION_ENABLED: 'false', // skip n8n's "about your company" survey
    EXECUTIONS_DATA_PRUNE: 'true',
    EXECUTIONS_DATA_MAX_AGE: '168',
    // The workflows read these through $env.
    N8N_BLOCK_ENV_ACCESS_IN_NODE: 'false',
    NODE_FUNCTION_ALLOW_BUILTIN: 'crypto',
    PRIMEFIT_API_URL: (file.PRIMEFIT_API_URL || 'https://api.myprimefit.online').replace(/\/$/, ''),
    PRIMEFIT_API_KEY: file.PRIMEFIT_API_KEY || '',
    APP_URL: file.APP_URL || 'https://myprimefit.online',
    GMAIL_USER: file.GMAIL_USER || 'contactmyprimefit@gmail.com',
    MAIL_FROM_NAME: file.MAIL_FROM_NAME || 'MyPrimeFit',
  };
  if (created) {
    say(`Created infra/n8n-local/.env with a new PRIMEFIT_API_KEY.
  Two things to do once:
  1. Copy that PRIMEFIT_API_KEY into the API's N8N_API_KEY
     (Hostinger > api.myprimefit.online > Environment variables), then redeploy the API.
  2. Put the Gmail app password of ${env.GMAIL_USER} in GMAIL_APP_PASSWORD in the same .env file,
     then run this command again so the email workflows switch on.`);
  }
  if (!env.PRIMEFIT_API_KEY) fail('PRIMEFIT_API_KEY is empty in infra/n8n-local/.env. Put the same value as the API\'s N8N_API_KEY there.');

  // 3. Gmail login for the "Gmail SMTP" credential the email workflows use. Imported again
  //    only when .env changes. n8n stores it encrypted; the temporary file is removed at once.
  const password = (file.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const smtp = { user: env.GMAIL_USER, password, host: file.SMTP_HOST || 'smtp.gmail.com', port: Number(file.SMTP_PORT || 465), secure: (file.SMTP_SECURE || 'true') !== 'false' };
  const credSum = fingerprint([smtp.user, smtp.password, smtp.host, String(smtp.port), String(smtp.secure)]);
  if (password && changed('credential', credSum)) {
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'primefit-n8n-'));
    const credFile = path.join(tmp, 'gmail.json');
    writeFileSync(credFile, JSON.stringify([{ id: 'gmailSmtp', name: 'Gmail SMTP', type: 'smtp', data: smtp }]), { mode: 0o600 });
    say('Saving the Gmail login in n8n');
    const ok = n8n(['import:credentials', `--input=${credFile}`], env, { quiet: true });
    rmSync(tmp, { recursive: true, force: true });
    if (!ok) fail('n8n could not save the Gmail login.');
    writeFileSync(marker('credential'), credSum);
  }

  // 4. Workflows 01-06, imported again whenever the files in infra/n8n-workflows change.
  const files = WORKFLOWS.map((f) => readFileSync(path.join(workflowsDir, f), 'utf8'));
  const flowSum = fingerprint([...files, password ? 'email-on' : 'email-off']);
  if (changed('workflows', flowSum)) {
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'primefit-wf-'));
    WORKFLOWS.forEach((f) => copyFileSync(path.join(workflowsDir, f), path.join(tmp, f)));
    say('Importing workflows 01-06');
    const imported = n8n(['import:workflow', '--separate', `--input=${tmp}`], env, { quiet: true });
    rmSync(tmp, { recursive: true, force: true });
    if (!imported) fail('n8n could not import the workflows.');
    const on = WORKFLOWS.filter((f) => password || !EMAIL_WORKFLOWS.has(f));
    say(`Switching on ${on.length} workflow${on.length === 1 ? '' : 's'} (takes a few seconds each)`);
    for (const f of on) {
      const id = JSON.parse(readFileSync(path.join(workflowsDir, f), 'utf8')).id;
      if (!n8n(['publish:workflow', `--id=${id}`], env, { quiet: true })) fail(`n8n could not switch on ${f}.`);
    }
    if (!password) say('Email workflows 02-06 stay off until GMAIL_APP_PASSWORD is set in infra/n8n-local/.env.');
    writeFileSync(marker('workflows'), flowSum);
  }

  // 5. Start n8n and keep it running.
  say(`Starting n8n. Open http://localhost:${env.N8N_PORT} (the first time, create the n8n owner account there).
  Workflows use the API at ${env.PRIMEFIT_API_URL}. Press Ctrl+C to stop.`);
  const child = spawn(process.execPath, [n8nBin, 'start'], { env, cwd: here, stdio: 'inherit' });
  const stop = (sig) => child.kill(sig);
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
  child.on('exit', (code) => process.exit(code ?? 0));
}

// Start here. n8n needs Node 24 or newer; with an older Node, borrow Node 24 through npx for this run.
const major = Number(process.versions.node.split('.')[0]);
if (major < 24) {
  if (process.env.PRIMEFIT_NODE_FALLBACK) fail(`n8n needs Node 24 or newer, and this is Node ${process.versions.node}. Install Node 24 from https://nodejs.org and run the command again.`);
  say(`This computer has Node ${process.versions.node}. n8n needs Node 24, so this run uses Node 24 through npx (downloads once).`);
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(npx, ['--yes', 'node@24', fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, PRIMEFIT_NODE_FALLBACK: '1' }, shell: process.platform === 'win32' });
  child.on('exit', (code) => process.exit(code ?? 1));
  child.on('error', () => fail('Could not start Node 24 through npx. Install Node 24 from https://nodejs.org and run the command again.'));
} else {
  main();
}
