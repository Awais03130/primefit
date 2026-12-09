// Starts n8n as a Hostinger Node.js web app.
// Hostinger gives the app its port in PORT and does not accept incoming WebSockets,
// so the editor uses server-sent events instead. Data (SQLite, encryption key) lives
// outside the app folder so a redeploy never wipes workflows or credentials.
const os = require('node:os');
const path = require('node:path');

const set = (key, value) => {
  if (!process.env[key]) process.env[key] = value;
};

process.env.N8N_PORT = process.env.PORT || process.env.N8N_PORT || '5678';
set('N8N_LISTEN_ADDRESS', '0.0.0.0');
set('N8N_PUSH_BACKEND', 'sse');
set('N8N_USER_FOLDER', path.join(os.homedir(), 'n8n-data'));
set('N8N_DIAGNOSTICS_ENABLED', 'false');
set('N8N_VERSION_NOTIFICATIONS_ENABLED', 'false');
set('N8N_PERSONALIZATION_ENABLED', 'false');
set('GENERIC_TIMEZONE', 'Asia/Karachi');
set('TZ', 'Asia/Karachi');
set('EXECUTIONS_DATA_PRUNE', 'true');
set('EXECUTIONS_DATA_MAX_AGE', '168');

process.argv.splice(2, 0, 'start');
require('n8n/bin/n8n');
