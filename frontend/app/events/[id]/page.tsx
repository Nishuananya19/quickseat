'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function EventSeatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [event, setEvent] = useState<any>(null);
  const [seats, setSeats] = useState<any[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<number[]>([]);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [message, setMessage] = useState<string>('');
  const [user, setUser] = useState<any>(null);

  const fetchEventAndSeats = async () => {
    const res = await fetch(`${API_URL}/events/${id}`);
    if (res.ok) {
      const data = await res.json();
      setEvent(data.event);
      setSeats(data.seats);

      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        const myHeldSeats = data.seats.filter(
          (s: any) => s.status === 'HELD' && s.held_by === parsedUser.id
        );
        if (myHeldSeats.length > 0) {
          setSelectedSeats(myHeldSeats.map((s: any) => s.id));
          setHoldExpiresAt(myHeldSeats[0].hold_expires_at);
        }
      }
    }
  };

  useEffect(() => {
    fetchEventAndSeats();
  }, [id]);

  useEffect(() => {
    if (!holdExpiresAt) return;
    const interval = setInterval(() => {
      const diff = Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        setSecondsLeft(0);
        setHoldExpiresAt(null);
        setSelectedSeats([]);
        fetchEventAndSeats();
        clearInterval(interval);
      } else {
        setSecondsLeft(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [holdExpiresAt]);

  const toggleSeat = (seatId: number, status: string) => {
    if (status !== 'AVAILABLE' || holdExpiresAt) return;
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId]
    );
  };

  const handleHoldSeats = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const res = await fetch(`${API_URL}/bookings/hold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventId: id, seatIds: selectedSeats }),
    });
    const data = await res.json();

    if (!res.ok) {
      setMessage(` ${data.message}`);
      fetchEventAndSeats();
    } else {
      setMessage(' Seats held! Confirm booking before timer runs out.');
      setHoldExpiresAt(data.expiresAt);
      fetchEventAndSeats();
    }
  };

  const handleConfirmBooking = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_URL}/bookings/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventId: id, seatIds: selectedSeats }),
    });
    const data = await res.json();

    if (!res.ok) {
      setMessage(` ${data.message}`);
    } else {
      setMessage(' Booking Confirmed!');
      setHoldExpiresAt(null);
      setSelectedSeats([]);
      fetchEventAndSeats();
    }
  };

  if (!event) return <div className="p-8 text-center">Loading event...</div>;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-6">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="text-indigo-600 font-medium hover:underline">
          ← Back to Events
        </Link>

        <div className="bg-white p-6 rounded-xl shadow-sm border mt-4">
          <h1 className="text-2xl font-bold">{event.title}</h1>
          <p className="text-gray-600 mt-1">{event.description} • {event.date}</p>

          {holdExpiresAt && secondsLeft > 0 && (
            <div className="mt-4 bg-amber-100 border border-amber-300 text-amber-900 p-3 rounded-lg flex justify-between items-center">
              <span className="font-semibold">⏳ Seats Held! Complete booking in:</span>
              <span className="text-xl font-bold font-mono">
                {mins}:{secs < 10 ? `0${secs}` : secs}
              </span>
            </div>
          )}

          {message && (
            <p className="mt-4 p-3 rounded-lg bg-indigo-50 text-indigo-800 font-medium text-sm">
              {message}
            </p>
          )}

          <div className="flex gap-4 text-xs mt-6 mb-4">
            <span className="flex items-center gap-1"><span className="w-4 h-4 bg-gray-200 rounded inline-block"></span> Available</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 bg-indigo-600 rounded inline-block"></span> Selected</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 bg-amber-400 rounded inline-block"></span> Held</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 bg-red-400 rounded inline-block"></span> Booked</span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2.5 mt-4">
            {seats.map((seat) => {
              const isSelected = selectedSeats.includes(seat.id);
              let bgColor = 'bg-gray-200 hover:bg-gray-300 text-gray-800';
              if (seat.status === 'BOOKED') bgColor = 'bg-red-400 text-white cursor-not-allowed';
              else if (seat.status === 'HELD') bgColor = 'bg-amber-400 text-gray-900 cursor-not-allowed';
              else if (isSelected) bgColor = 'bg-indigo-600 text-white';

              return (
                <button
                  key={seat.id}
                  onClick={() => toggleSeat(seat.id, seat.status)}
                  disabled={seat.status !== 'AVAILABLE' && !isSelected}
                  className={`py-2.5 rounded-lg font-semibold text-sm transition ${bgColor}`}
                >
                  {seat.seat_number}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex gap-4">
            {!holdExpiresAt ? (
              <button
                onClick={handleHoldSeats}
                disabled={selectedSeats.length === 0}
                className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:bg-gray-300"
              >
                Hold Selected Seats ({selectedSeats.length})
              </button>
            ) : (
              <button
                onClick={handleConfirmBooking}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700"
              >
                Confirm Booking Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
