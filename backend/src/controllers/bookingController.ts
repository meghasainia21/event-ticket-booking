import type { Request, Response } from 'express';
import { bookingService } from '../services/bookingService';
import { presentBooking, presentEvent } from '../utils/serializers';

export const bookingController = {
  async book(req: Request, res: Response) {
    const booking = await bookingService.book(req.user!.id, req.params.id, req.body.tickets);
    res.status(201).json({ data: presentBooking(booking) });
  },
  async addSeats(req: Request, res: Response) {
    const event = await bookingService.addSeats(req.params.id, req.body.seats);
    res.json({ data: presentEvent(event) });
  },
  async listMine(req: Request, res: Response) {
    const bookings = await bookingService.listForUser(req.user!.id);
    const now = new Date();
    res.json({ data: bookings.map((b) => presentBooking(b, now)) });
  },
  async cancel(req: Request, res: Response) {
    res.json({ data: presentBooking(await bookingService.cancel(req.user!.id, req.params.id)) });
  },
};
