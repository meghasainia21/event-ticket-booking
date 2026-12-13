import { Router } from 'express';
import { bookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authenticate';
import { asyncHandler } from '../utils/asyncHandler';

export const bookingRoutes = Router();

bookingRoutes.use(authenticate);
bookingRoutes.get('/me', asyncHandler(bookingController.listMine));
bookingRoutes.post('/:id/cancel', asyncHandler(bookingController.cancel));
