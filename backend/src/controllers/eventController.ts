import type { Request, Response } from 'express';
import { eventService } from '../services/eventService';
import { presentEvent } from '../utils/serializers';
import { getValidatedQuery } from '../middleware/validate';
import type { SearchEventsInput } from '../validators/event.validators';

export const eventController = {
  async create(req: Request, res: Response) {
    res.status(201).json({ data: presentEvent(await eventService.create(req.body)) });
  },
  async list(req: Request, res: Response) {
    const { includePast } = getValidatedQuery<{ includePast: boolean }>(req);
    res.json({ data: (await eventService.list(includePast)).map(presentEvent) });
  },
  async search(req: Request, res: Response) {
    const events = await eventService.search(getValidatedQuery<SearchEventsInput>(req));
    res.json({ data: events.map(presentEvent) });
  },
  async getById(req: Request, res: Response) {
    res.json({ data: presentEvent(await eventService.getById(req.params.id)) });
  },
  async update(req: Request, res: Response) {
    res.json({ data: presentEvent(await eventService.update(req.params.id, req.body)) });
  },
  async remove(req: Request, res: Response) {
    await eventService.remove(req.params.id);
    res.status(204).send();
  },
};
