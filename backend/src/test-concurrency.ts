const API_URL = 'http://localhost:5000/api';

async function runConcurrencyTest() {
  console.log(' Starting Concurrency Test (50 requests for 10 seats)...\n');

  const uniqueId = Date.now();

  await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Admin', email: `admin_${uniqueId}@test.com`, password: 'password123', role: 'ADMIN' }),
  });
  const adminLogin = await (await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `admin_${uniqueId}@test.com`, password: 'password123' }),
  })).json();

  const orgReg = await (await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Org', email: `org_${uniqueId}@test.com`, password: 'password123', role: 'ORGANIZER' }),
  })).json();

  await fetch(`${API_URL}/auth/approve-organizer/${orgReg.user.id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminLogin.accessToken}` },
  });

  const orgLogin = await (await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `org_${uniqueId}@test.com`, password: 'password123' }),
  })).json();

  const eventRes = await (await fetch(`${API_URL}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgLogin.accessToken}` },
    body: JSON.stringify({ title: 'Concurrency Concert', description: 'Stress test event', date: '2027-01-15', totalSeats: 10 }),
  })).json();
  const eventId = eventRes.event._id;

  await fetch(`${API_URL}/events/${eventId}/publish`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${orgLogin.accessToken}` },
  });

  const eventDetails = await (await fetch(`${API_URL}/events/${eventId}`)).json();
  const seatIds: number[] = eventDetails.seats.map((s: any) => s.id);
  console.log(` Created Event with ${seatIds.length} seats.`);

  await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Attendee', email: `att_${uniqueId}@test.com`, password: 'password123', role: 'ATTENDEE' }),
  });
  const attLogin = await (await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `att_${uniqueId}@test.com`, password: 'password123' }),
  })).json();

  console.log('⚡ Firing 50 simultaneous booking attempts for the 10 seats...');
  const attempts = Array.from({ length: 50 }, (_, index) => {
    const targetSeatId = seatIds[index % 10]; 
    return (async () => {
      const holdRes = await fetch(`${API_URL}/bookings/hold`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${attLogin.accessToken}` },
        body: JSON.stringify({ eventId, seatIds: [targetSeatId] }),
      });
      if (!holdRes.ok) return { status: holdRes.status };

      const confirmRes = await fetch(`${API_URL}/bookings/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${attLogin.accessToken}` },
        body: JSON.stringify({ eventId, seatIds: [targetSeatId] }),
      });
      return { status: confirmRes.status };
    })();
  });

  const results = await Promise.all(attempts);
  const succeeded = results.filter((r) => r.status === 201).length;
  const failed = results.filter((r) => r.status !== 201).length;

  console.log('\n TEST RESULTS:');
  console.log(` Successful Bookings: ${succeeded} (Must be exactly 10)`);
  console.log(` Rejected (Conflict/Locked): ${failed} (Must be 40)`);
}

runConcurrencyTest();
