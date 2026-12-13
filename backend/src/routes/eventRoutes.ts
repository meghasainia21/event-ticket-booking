import { Router } from 'express';
import { bookingController } from '../controllers/bookingController';
import { eventController } from '../controllers/eventController';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { bookTicketsSchema } from '../validators/booking.validators';
import {
  addSeatsSchema,
  createEventSchema,
  listEventsSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/event.validators';

export const eventRoutes = Router();

// Public (browsing needs no account)
eventRoutes.get('/', validate(listEventsSchema, 'query'), asyncHandler(eventController.list));
// NOTE: '/search' must be declared before '/:id' or "search" would be treated as an id.
eventRoutes.get(
  '/search',
  validate(searchEventsSchema, 'query'),
  asyncHandler(eventController.search),
);
eventRoutes.get('/:id', asyncHandler(eventController.getById));

// Admin only
eventRoutes.post(
  '/',
  authenticate,
  requireAdmin,
  validate(createEventSchema),
  asyncHandler(eventController.create),
);
eventRoutes.put(
  '/:id',
  authenticate,
  requireAdmin,
  validate(updateEventSchema),
  asyncHandler(eventController.update),
);
eventRoutes.delete('/:id', authenticate, requireAdmin, asyncHandler(eventController.remove));
eventRoutes.post(
  '/:id/add-seats',
  authenticate,
  requireAdmin,
  validate(addSeatsSchema),
  asyncHandler(bookingController.addSeats),
);

// Any authenticated user
eventRoutes.post(
  '/:id/book',
  authenticate,
  validate(bookTicketsSchema),
  asyncHandler(bookingController.book),
);
