import { Router } from 'express';
import { authRoutes } from './authRoutes';
import { bookingRoutes } from './bookingRoutes';
import { eventRoutes } from './eventRoutes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});
apiRouter.use('/auth', authRoutes);
apiRouter.use('/events', eventRoutes);
apiRouter.use('/bookings', bookingRoutes);
