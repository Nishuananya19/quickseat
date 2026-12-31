import { Router, Response } from 'express';
import { z } from 'zod';
import { EventModel, ActivityLogModel, pgPool } from '../db';
import { AuthRequest, verifyToken, requireRole } from '../middleware';

const router = Router();

const createEventSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  date: z.string(),
  totalSeats: z.number().int().min(1).max(200),
});

router.post('/', verifyToken, requireRole(['ORGANIZER']), async (req: AuthRequest, res: Response) => {
  const parsed = createEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid event data', errors: parsed.error.issues });
    return;
  }

  const { title, description, date, totalSeats } = parsed.data;

  const event = await EventModel.create({
    title,
    description,
    date,
    organizerId: req.user!.id,
    totalSeats,
    isPublished: false,
  });

  const seatValues: string[] = [];
  for (let i = 1; i <= totalSeats; i++) {
    seatValues.push(`('${event._id.toString()}', 'S${i}', 'AVAILABLE')`);
  }
  await pgPool.query(`INSERT INTO seats (event_id, seat_number, status) VALUES ${seatValues.join(', ')}`);

  res.status(201).json({ message: 'Event created (Draft)', event });
});

router.patch('/:id/publish', verifyToken, requireRole(['ORGANIZER']), async (req: AuthRequest, res: Response) => {
  const event = await EventModel.findById(req.params.id);
  if (!event) {
    res.status(404).json({ message: 'Event not found' });
    return;
  }

  if (event.organizerId !== req.user!.id) {
    res.status(403).json({ message: 'Forbidden: You can only publish your own events' });
    return;
  }

  event.isPublished = true;
  await event.save();

  await ActivityLogModel.create({
    action: 'EVENT_PUBLISHED',
    userId: req.user!.id,
    eventId: event._id.toString(),
    details: `Event "${event.title}" published`,
  });

  res.json({ message: 'Event published successfully', event });
});

router.get('/', async (req: AuthRequest, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const events = await EventModel.find({ isPublished: true })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await EventModel.countDocuments({ isPublished: true });

  res.json({
    events,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get('/manage/all', verifyToken, requireRole(['ADMIN', 'ORGANIZER']), async (req: AuthRequest, res: Response) => {
  const filter = req.user!.role === 'ADMIN' ? {} : { organizerId: req.user!.id };
  const events = await EventModel.find(filter).sort({ createdAt: -1 });
  res.json(events);
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const event = await EventModel.findById(req.params.id);
  if (!event) {
    res.status(404).json({ message: 'Event not found' });
    return;
  }

  await pgPool.query(
    `UPDATE seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL 
     WHERE event_id = $1 AND status = 'HELD' AND hold_expires_at < NOW()`,
    [req.params.id]
  );

  const seatsResult = await pgPool.query(
    'SELECT id, seat_number, status, held_by, hold_expires_at FROM seats WHERE event_id = $1 ORDER BY id ASC',
    [req.params.id]
  );

  res.json({ event, seats: seatsResult.rows });
});

export default router;
