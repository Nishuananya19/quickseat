import { Pool } from 'pg';
import mongoose from 'mongoose';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);

dotenv.config();

export const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, 
});

export const redis = new Redis(process.env.REDIS_URL as string, {
  tls: { rejectUnauthorized: false }, 
});

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  date: { type: String, required: true },
  organizerId: { type: Number, required: true }, 
  totalSeats: { type: Number, required: true },
  isPublished: { type: Boolean, default: false },
}, { timestamps: true });

const activityLogSchema = new mongoose.Schema({
  action: { type: String, required: true }, 
  userId: { type: Number, required: true },
  eventId: { type: String, required: true },
  details: { type: String },
}, { timestamps: true });

export const EventModel = mongoose.model('Event', eventSchema);
export const ActivityLogModel = mongoose.model('ActivityLog', activityLogSchema);

export const initDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI as string);
    console.log('MongoDB Connected');

    await redis.ping();
    console.log('Redis Connected');

    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'ORGANIZER', 'ATTENDEE')),
        is_approved BOOLEAN DEFAULT FALSE
      );

      CREATE TABLE IF NOT EXISTS seats (
        id SERIAL PRIMARY KEY,
        event_id VARCHAR(100) NOT NULL,
        seat_number VARCHAR(20) NOT NULL,
        status VARCHAR(20) DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'HELD', 'BOOKED')),
        held_by INT REFERENCES users(id),
        hold_expires_at TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id),
        event_id VARCHAR(100) NOT NULL,
        seat_ids INT[] NOT NULL,
        status VARCHAR(20) DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED')),
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log(' PostgreSQL Connected & Tables Ready');
  } catch (error) {
    console.error(' Database Connection Error:', error);
    process.exit(1);
  }
};
