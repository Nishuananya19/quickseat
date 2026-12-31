'use server';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export async function loginAction(prevState: any, formData: FormData) {
  const email = formData.get('email');
  const password = formData.get('password');

  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    return { error: data.message || 'Login failed', success: false };
  }

  return {
    success: true,
    accessToken: data.accessToken,
    user: data.user,
  };
}

export async function registerAction(prevState: any, formData: FormData) {
  const name = formData.get('name');
  const email = formData.get('email');
  const password = formData.get('password');
  const role = formData.get('role');

  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, role }),
  });

  const data = await res.json();
  if (!res.ok) {
    return { error: data.message || 'Registration failed', success: false };
  }

  return { success: true, message: 'Account created! Please login now.' };
}

export async function createEventAction(prevState: any, formData: FormData) {
  const token = formData.get('token');
  const title = formData.get('title');
  const description = formData.get('description');
  const date = formData.get('date');
  const totalSeats = Number(formData.get('totalSeats'));

  const res = await fetch(`${API_URL}/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ title, description, date, totalSeats }),
  });

  const data = await res.json();
  if (!res.ok) {
    return { error: data.message || 'Failed to create event', success: false };
  }

  return { success: true, message: 'Event created! Click Publish to make it live.' };
}
