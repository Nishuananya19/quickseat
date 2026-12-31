import { Router, Response } from 'express';
import { pgPool, ActivityLogModel } from '../db';
import { AuthRequest, verifyToken, requireRole } from '../middleware';

const router = Router();
const HOLD_DURATION_MINUTES = 10; 


router.post('/hold', verifyToken, requireRole(['ATTENDEE']), async (req: AuthRequest, res: Response) => {
  const { eventId, seatIds } = req.body as { eventId: string; seatIds: number[] };
  if (!eventId || !Array.isArray(seatIds) || seatIds.length === 0) {
    res.status(400).json({ message: 'eventId and seatIds array are required' });
    return;
  }

  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL 
       WHERE id = ANY($1) AND status = 'HELD' AND hold_expires_at < NOW()`,
      [seatIds]
    );

    const checkSeats = await client.query(
      'SELECT * FROM seats WHERE id = ANY($1) AND event_id = $2 FOR UPDATE',
      [seatIds, eventId]
    );

    if (checkSeats.rows.length !== seatIds.length) {
      await client.query('ROLLBACK');
      res.status(400).json({ message: 'Some seats do not exist' });
      return;
    }

    const unavailable = checkSeats.rows.filter((s) => s.status !== 'AVAILABLE');
    if (unavailable.length > 0) {
      await client.query('ROLLBACK');
      res.status(409).json({ message: 'One or more seats are already held or booked' });
      return;
    }

    const expiresAt = new Date(Date.now() + HOLD_DURATION_MINUTES * 60 * 1000);

    await client.query(
      `UPDATE seats SET status = 'HELD', held_by = $1, hold_expires_at = $2 WHERE id = ANY($3)`,
      [req.user!.id, expiresAt, seatIds]
    );

    await client.query('COMMIT'); 
    res.json({ message: 'Seats held for 10 minutes', expiresAt, seatIds });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

router.post('/confirm', verifyToken, requireRole(['ATTENDEE']), async (req: AuthRequest, res: Response) => {
  const { eventId, seatIds } = req.body as { eventId: string; seatIds: number[] };
  if (!eventId || !Array.isArray(seatIds) || seatIds.length === 0) {
    res.status(400).json({ message: 'eventId and seatIds are required' });
    return;
  }

  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');

    const seatsResult = await client.query(
      'SELECT * FROM seats WHERE id = ANY($1) AND event_id = $2 FOR UPDATE',
      [seatIds, eventId]
    );

    const now = new Date();
    const validToBook = seatsResult.rows.every(
      (s) => s.status === 'HELD' && s.held_by === req.user!.id && new Date(s.hold_expires_at) > now
    );

    if (!validToBook || seatsResult.rows.length !== seatIds.length) {
      await client.query('ROLLBACK');
      res.status(409).json({ message: 'Seats are not held by you or your 10-minute hold has expired' });
      return;
    }

    await client.query(
      `UPDATE seats SET status = 'BOOKED', held_by = NULL, hold_expires_at = NULL WHERE id = ANY($1)`,
      [seatIds]
    );

    const bookingRes = await client.query(
      `INSERT INTO bookings (user_id, event_id, seat_ids, status) VALUES ($1, $2, $3, 'CONFIRMED') RETURNING *`,
      [req.user!.id, eventId, seatIds]
    );

    await client.query('COMMIT');

    await ActivityLogModel.create({
      action: 'SEAT_BOOKED',
      userId: req.user!.id,
      eventId,
      details: `Booked seats: ${seatIds.join(', ')}`,
    });

    res.status(201).json({ message: 'Booking confirmed!', booking: bookingRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

router.post('/cancel/:bookingId', verifyToken, requireRole(['ATTENDEE']), async (req: AuthRequest, res: Response) => {
  const { bookingId } = req.params;
  const client = await pgPool.connect();

  try {
    await client.query('BEGIN');

    const bookingRes = await client.query(
      'SELECT * FROM bookings WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [bookingId, req.user!.id]
    );

    const booking = bookingRes.rows[0];
    if (!booking || booking.status === 'CANCELLED') {
      await client.query('ROLLBACK');
      res.status(400).json({ message: 'Valid booking not found' });
      return;
    }

    await client.query(`UPDATE bookings SET status = 'CANCELLED' WHERE id = $1`, [bookingId]);
    await client.query(`UPDATE seats SET status = 'AVAILABLE' WHERE id = ANY($1)`, [booking.seat_ids]);

    await client.query('COMMIT');

    await ActivityLogModel.create({
      action: 'BOOKING_CANCELLED',
      userId: req.user!.id,
      eventId: booking.event_id,
      details: `Cancelled booking #${bookingId}`,
    });

    res.json({ message: 'Booking cancelled and seats released' });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

router.get('/my-bookings', verifyToken, requireRole(['ATTENDEE']), async (req: AuthRequest, res: Response) => {
  const result = await pgPool.query('SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC', [req.user!.id]);
  res.json(result.rows);
});

export default router;
