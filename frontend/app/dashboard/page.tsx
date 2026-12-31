'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createEventAction } from '../actions';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string>('');
  const [organizers, setOrganizers] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);

  const [createState, createDispatch, isCreating] = useActionState(createEventAction, null);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (!savedToken || !savedUser) {
      router.push('/login');
      return;
    }
    const parsedUser = JSON.parse(savedUser);
    setToken(savedToken);
    setUser(parsedUser);
    loadDashboardData(savedToken, parsedUser.role);
  }, [router, createState]);

  const loadDashboardData = async (authToken: string, role: string) => {
    const headers = { Authorization: `Bearer ${authToken}` };

    if (role === 'ADMIN') {
      const orgRes = await fetch(`${API_URL}/auth/organizers`, { headers });
      if (orgRes.ok) setOrganizers(await orgRes.json());

      const evRes = await fetch(`${API_URL}/events/manage/all`, { headers });
      if (evRes.ok) setEvents(await evRes.json());
    } else if (role === 'ORGANIZER') {
      const evRes = await fetch(`${API_URL}/events/manage/all`, { headers });
      if (evRes.ok) setEvents(await evRes.json());
    } else if (role === 'ATTENDEE') {
      const bookRes = await fetch(`${API_URL}/bookings/my-bookings`, { headers });
      if (bookRes.ok) setBookings(await bookRes.json());
    }
  };

  const handleApproveOrganizer = async (id: number) => {
    await fetch(`${API_URL}/auth/approve-organizer/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadDashboardData(token, user.role);
  };

  const handlePublishEvent = async (id: string) => {
    await fetch(`${API_URL}/events/${id}/publish`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadDashboardData(token, user.role);
  };

  const handleCancelBooking = async (bookingId: number) => {
    await fetch(`${API_URL}/bookings/cancel/${bookingId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadDashboardData(token, user.role);
  };

  const handleLogout = () => {
    localStorage.clear();
    router.push('/login');
  };

  if (!user) return <div className="p-8 text-center">Loading dashboard...</div>;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <nav className="bg-white shadow-sm px-6 py-4 flex justify-between items-center">
        <Link href="/" className="text-2xl font-bold text-indigo-600">
          🎟️ QuickSeat
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full font-semibold">
            {user.name} ({user.role})
          </span>
          <button onClick={handleLogout} className="text-red-600 font-medium hover:underline">
            Logout
          </button>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto p-6 space-y-8">
        {user.role === 'ADMIN' && (
          <>
            <section className="bg-white p-6 rounded-xl shadow-sm border">
              <h2 className="text-xl font-bold mb-4">Approve Organizers</h2>
              {organizers.length === 0 ? (
                <p className="text-gray-500">No organizers registered yet.</p>
              ) : (
                <div className="space-y-3">
                  {organizers.map((org) => (
                    <div key={org.id} className="flex justify-between items-center border-b pb-3">
                      <div>
                        <p className="font-semibold">{org.name}</p>
                        <p className="text-sm text-gray-500">{org.email}</p>
                      </div>
                      {org.is_approved ? (
                        <span className="text-green-600 font-semibold text-sm">✅ Approved</span>
                      ) : (
                        <button
                          onClick={() => handleApproveOrganizer(org.id)}
                          className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm hover:bg-indigo-700"
                        >
                          Approve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white p-6 rounded-xl shadow-sm border">
              <h2 className="text-xl font-bold mb-4">All Platform Events</h2>
              <div className="space-y-2">
                {events.map((ev) => (
                  <div key={ev._id} className="flex justify-between border-b pb-2">
                    <span>{ev.title} ({ev.totalSeats} seats)</span>
                    <span className="text-sm font-medium">
                      {ev.isPublished ? '🟢 Published' : '🟡 Draft'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {user.role === 'ORGANIZER' && (
          <>
            <section className="bg-white p-6 rounded-xl shadow-sm border">
              <h2 className="text-xl font-bold mb-4">Create New Event</h2>
              {createState?.error && (
                <p className="bg-red-100 text-red-700 p-2 rounded mb-3 text-sm">{createState.error}</p>
              )}
              {createState?.success && (
                <p className="bg-green-100 text-green-700 p-2 rounded mb-3 text-sm">{createState.message}</p>
              )}
              <form action={createDispatch} className="grid md:grid-cols-2 gap-4">
                <input type="hidden" name="token" value={token} />
                <input name="title" placeholder="Event Title" required className="p-2.5 border rounded-lg" />
                <input name="date" type="date" required className="p-2.5 border rounded-lg" />
                <input name="totalSeats" type="number" min="1" max="200" placeholder="Total Seats (e.g. 20)" required className="p-2.5 border rounded-lg" />
                <input name="description" placeholder="Short Description" required className="p-2.5 border rounded-lg" />
                <button
                  type="submit"
                  disabled={isCreating}
                  className="md:col-span-2 bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700"
                >
                  {isCreating ? 'Creating...' : 'Create Event'}
                </button>
              </form>
            </section>

            <section className="bg-white p-6 rounded-xl shadow-sm border">
              <h2 className="text-xl font-bold mb-4">My Events</h2>
              <div className="space-y-3">
                {events.map((ev) => (
                  <div key={ev._id} className="flex justify-between items-center border-b pb-3">
                    <div>
                      <p className="font-semibold">{ev.title}</p>
                      <p className="text-sm text-gray-500">{ev.date} • {ev.totalSeats} seats</p>
                    </div>
                    {ev.isPublished ? (
                      <span className="text-green-600 font-semibold text-sm">🟢 Live</span>
                    ) : (
                      <button
                        onClick={() => handlePublishEvent(ev._id)}
                        className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm hover:bg-green-700"
                      >
                        Publish Now
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {user.role === 'ATTENDEE' && (
          <section className="bg-white p-6 rounded-xl shadow-sm border">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">My Bookings</h2>
              <Link href="/" className="text-indigo-600 font-medium hover:underline">
                + Book More Tickets
              </Link>
            </div>
            {bookings.length === 0 ? (
              <p className="text-gray-500">You haven't booked any tickets yet.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div key={b.id} className="flex justify-between items-center border-b pb-3">
                    <div>
                      <p className="font-semibold">Booking #{b.id} (Event: {b.event_id})</p>
                      <p className="text-sm text-gray-500">Seat IDs: {b.seat_ids.join(', ')}</p>
                    </div>
                    {b.status === 'CONFIRMED' ? (
                      <button
                        onClick={() => handleCancelBooking(b.id)}
                        className="bg-red-100 text-red-700 px-3 py-1 rounded-lg text-sm hover:bg-red-200"
                      >
                        Cancel Booking
                      </button>
                    ) : (
                      <span className="text-gray-400 text-sm font-medium">Cancelled</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
