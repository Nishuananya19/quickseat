'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { loginAction, registerAction } from '../actions';
import Link from 'next/link';

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const router = useRouter();

  const [loginState, loginDispatch, isLoginPending] = useActionState(loginAction, null);
  const [regState, regDispatch, isRegPending] = useActionState(registerAction, null);

  useEffect(() => {
    if (loginState?.success && loginState.accessToken) {
      localStorage.setItem('token', loginState.accessToken);
      localStorage.setItem('user', JSON.stringify(loginState.user));
      router.push('/dashboard');
    }
  }, [loginState, router]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4 text-gray-900">
      <Link href="/" className="text-2xl font-bold text-indigo-600 mb-6">
        🎟️ QuickSeat
      </Link>

      <div className="bg-white p-8 rounded-xl shadow-md w-full max-w-md border">
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setIsRegister(false)}
            className={`flex-1 py-2 rounded-lg font-medium ${
              !isRegister ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Login
          </button>
          <button
            onClick={() => setIsRegister(true)}
            className={`flex-1 py-2 rounded-lg font-medium ${
              isRegister ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            Register
          </button>
        </div>

        {!isRegister ? (
          <form action={loginDispatch} className="space-y-4">
            <h2 className="text-xl font-bold">Welcome Back</h2>
            {loginState?.error && (
              <p className="bg-red-100 text-red-700 p-2 rounded text-sm">{loginState.error}</p>
            )}
            <input
              name="email"
              type="email"
              placeholder="Email"
              required
              className="w-full p-2.5 border rounded-lg"
            />
            <input
              name="password"
              type="password"
              placeholder="Password"
              required
              className="w-full p-2.5 border rounded-lg"
            />
            <button
              type="submit"
              disabled={isLoginPending}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700"
            >
              {isLoginPending ? 'Logging in...' : 'Login'}
            </button>
          </form>
        ) : (
          <form action={regDispatch} className="space-y-4">
            <h2 className="text-xl font-bold">Create Account</h2>
            {regState?.error && (
              <p className="bg-red-100 text-red-700 p-2 rounded text-sm">{regState.error}</p>
            )}
            {regState?.success && (
              <p className="bg-green-100 text-green-700 p-2 rounded text-sm">{regState.message}</p>
            )}
            <input
              name="name"
              type="text"
              placeholder="Full Name"
              required
              className="w-full p-2.5 border rounded-lg"
            />
            <input
              name="email"
              type="email"
              placeholder="Email"
              required
              className="w-full p-2.5 border rounded-lg"
            />
            <input
              name="password"
              type="password"
              placeholder="Password (min 6 chars)"
              required
              className="w-full p-2.5 border rounded-lg"
            />
            <select name="role" className="w-full p-2.5 border rounded-lg bg-white">
              <option value="ATTENDEE">Attendee (Book Tickets)</option>
              <option value="ORGANIZER">Organizer (Host Events)</option>
              <option value="ADMIN">Admin (Approve Organizers)</option>
            </select>
            <button
              type="submit"
              disabled={isRegPending}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700"
            >
              {isRegPending ? 'Registering...' : 'Register'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
