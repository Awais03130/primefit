import 'dotenv/config';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable ${name}. See backend/.env.example.`);
  }
  return value;
}

const isTest = process.env.NODE_ENV === 'test';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: required('MONGODB_URI', isTest ? 'mongodb://127.0.0.1:27017/primefit_test' : undefined),
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret' : undefined),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || '',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  mail: {
    // Gmail address that sends every email, and its 16-letter app password (spaces are ignored).
    user: (process.env.GMAIL_USER || '').trim(),
    appPassword: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
    fromName: process.env.MAIL_FROM_NAME || 'MyPrimeFit',
    // Gmail by default. Another server only for local testing.
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== 'false',
  },
  n8n: {
    apiKey: process.env.N8N_API_KEY || '',
  },
};

export const allowedOrigins = env.frontendUrl
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
