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

// Public address behind Hostinger's HTTPS proxy.
set('N8N_HOST', 'n8n.myprimefit.online');
set('N8N_PROTOCOL', 'https');
set('WEBHOOK_URL', `https://${process.env.N8N_HOST}/`);
set('N8N_PROXY_HOPS', '1');
set('N8N_SECURE_COOKIE', 'true');

// The MyPrimeFit workflows read these through $env. None of them is a secret;
// PRIMEFIT_API_KEY is, and it is set only in Hostinger's environment variables.
set('N8N_BLOCK_ENV_ACCESS_IN_NODE', 'false');
set('NODE_FUNCTION_ALLOW_BUILTIN', 'crypto');
set('PRIMEFIT_API_URL', 'https://api.myprimefit.online');
set('APP_URL', 'https://myprimefit.online');
set('GMAIL_USER', 'contactmyprimefit@gmail.com');
set('MAIL_FROM_NAME', 'MyPrimeFit');

process.argv.splice(2, 0, 'start');
require('n8n/bin/n8n');
