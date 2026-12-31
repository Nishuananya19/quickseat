import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const resolvedParams = await searchParams;
  const page = Number(resolvedParams.page) || 1;

  let events = [];
  let pagination = { page: 1, totalPages: 1 };

  try {
    const res = await fetch(`${API_URL}/events?page=${page}&limit=6`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      events = data.events || [];
      pagination = data.pagination || { page: 1, totalPages: 1 };
    }
  } catch (err) {
    console.error('Failed to fetch events:', err);
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <nav className="bg-white shadow-sm px-6 py-4 flex justify-between items-center">
        <Link href="/" className="text-2xl font-bold text-indigo-600">
          🎟️ QuickSeat
        </Link>
        <div className="space-x-4">
          <Link href="/dashboard" className="text-gray-700 hover:text-indigo-600 font-medium">
            Dashboard
          </Link>
          <Link
            href="/login"
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
          >
            Login / Register
          </Link>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto p-6">
        <h1 className="text-3xl font-bold mb-6">Upcoming Live Events</h1>

        {events.length === 0 ? (
          <p className="text-gray-500 bg-white p-8 rounded-xl shadow-sm text-center">
            No published events right now. Login as an Organizer to create and publish one!
          </p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event: any) => (
              <div key={event._id} className="bg-white p-6 rounded-xl shadow-sm border flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold bg-indigo-100 text-indigo-700 px-2 py-1 rounded">
                    {event.date}
                  </span>
                  <h2 className="text-xl font-bold mt-3">{event.title}</h2>
                  <p className="text-gray-600 text-sm mt-2">{event.description}</p>
                  <p className="text-sm font-medium text-gray-800 mt-4">
                    Total Seats: {event.totalSeats}
                  </p>
                </div>
                <Link
                  href={`/events/${event._id}`}
                  className="mt-6 block text-center bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 font-medium"
                >
                  Select Seats →
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.totalPages > 1 && (
          <div className="flex justify-center gap-4 mt-8">
            {page > 1 && (
              <Link
                href={`/?page=${page - 1}`}
                className="px-4 py-2 bg-white border rounded-lg hover:bg-gray-100"
              >
                ← Previous
              </Link>
            )}
            <span className="px-4 py-2 font-medium">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            {page < pagination.totalPages && (
              <Link
                href={`/?page=${page + 1}`}
                className="px-4 py-2 bg-white border rounded-lg hover:bg-gray-100"
              >
                Next →
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
