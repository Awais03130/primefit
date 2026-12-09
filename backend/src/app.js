import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoose from 'mongoose';
import { allowedOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/common.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import profileRoutes from './routes/profile.js';
import membershipRoutes from './routes/memberships.js';
import attendanceRoutes from './routes/attendance.js';
import foodRoutes from './routes/foods.js';
import mealRoutes from './routes/meals.js';
import dietPlanRoutes from './routes/dietPlans.js';
import workoutRoutes from './routes/workouts.js';
import chatRoutes from './routes/chat.js';
import coachRoutes from './routes/coach.js';
import dashboardRoutes from './routes/dashboard.js';
import uploadRoutes from './routes/uploads.js';
import automationRoutes from './routes/automation.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render and Cloudflare sit in front of the app
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '200kb' }));

  app.get('/health', (_req, res) => {
    const state = ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';
    res.status(state === 'connected' ? 200 : 503).json({ status: state === 'connected' ? 'ok' : 'degraded', database: state, time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/automation', automationRoutes); // x-api-key only, so it must come before the /api routers
  app.use('/api', userRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api', membershipRoutes);
  app.use('/api', attendanceRoutes);
  app.use('/api/foods', foodRoutes);
  app.use('/api/meals', mealRoutes);
  app.use('/api/diet-plans', dietPlanRoutes);
  app.use('/api', workoutRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api', coachRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
