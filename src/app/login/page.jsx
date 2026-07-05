'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Loader2, Lock, Mail, AlertTriangle } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000'}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'فشل تسجيل الدخول. يرجى التحقق من بياناتك.');
      }

      // حفظ الرمز في التخزين المحلي
      window.localStorage.setItem('omega_auth_token', data.data.token);
      window.localStorage.setItem('omega_user', JSON.stringify(data.data.user));

      // إعادة التوجيه إلى لوحة التحكم
      router.push('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 py-12 sm:px-6 lg:px-8 text-ink" dir="rtl">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl bg-white p-2 shadow-lg border border-slate-200">
          <img src="/logo/logo33.png" alt="Omega Logo" className="h-full w-full object-contain" />
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-950">
          أوميجا ERP
        </h2>
        <p className="mt-2 text-center text-sm font-semibold text-slate-500">
          تسجيل الدخول إلى النظام المالي للمقاولات
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white px-4 py-8 shadow-panel sm:rounded-xl sm:px-10 border border-slate-200">
          <form className="space-y-6" onSubmit={handleLogin}>
            {error && (
              <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />
                <p className="font-semibold">{error}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700">البريد الإلكتروني</label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                  <Mail className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block h-12 w-full rounded-md border border-slate-300 bg-white pr-10 pl-3 text-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                  placeholder="admin@omega.com"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700">كلمة المرور</label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block h-12 w-full rounded-md border border-slate-300 bg-white pr-10 pl-3 text-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="remember-me" className="block text-sm font-semibold text-slate-700">
                  تذكرني
                </label>
              </div>

              <div className="text-sm">
                <a href="#" className="font-bold text-emerald-700 hover:text-emerald-800 transition">
                  نسيت كلمة المرور؟
                </a>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-400"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              تسجيل الدخول
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
