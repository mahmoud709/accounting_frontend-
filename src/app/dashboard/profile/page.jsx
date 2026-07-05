'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Mail, Hash, Shield, LogOut, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    const storedUser = window.localStorage.getItem('omega_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (err) {
        console.error('Failed to parse user data');
      }
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    window.localStorage.removeItem('omega_auth_token');
    window.localStorage.removeItem('omega_user');
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <User className="h-16 w-16 text-slate-300 mb-4" />
        <h2 className="text-xl font-bold text-slate-700">لم يتم العثور على بيانات المستخدم</h2>
        <p className="mt-2 text-sm text-slate-500">الرجاء تسجيل الدخول مرة أخرى.</p>
        <button onClick={handleLogout} className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-md font-bold hover:bg-indigo-700 transition">
          العودة لتسجيل الدخول
        </button>
      </div>
    );
  }

  const roleLabels = {
    Admin: 'مدير النظام',
    Accountant: 'محاسب',
    Engineer: 'مهندس',
    Viewer: 'مشاهد',
  };

  return (
    <section className="mx-auto max-w-4xl py-6" dir="rtl">
      {/* Header section */}
      <div className="mb-8">
        <h1 className="text-3xl font-black text-slate-900">الملف الشخصي</h1>
        <p className="mt-2 text-sm font-semibold text-slate-500">استعرض بيانات حسابك وصلاحياتك في النظام بأمان</p>
      </div>

      {/* Profile Card */}
      <div className="relative overflow-hidden rounded-2xl bg-white shadow-xl shadow-slate-200/50 border border-slate-100">
        {/* Top Cover */}
        <div className="h-40 bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-800 relative">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 mix-blend-overlay"></div>
        </div>
        
        {/* Avatar & Basic Info */}
        <div className="px-8 pb-10">
          <div className="relative flex flex-col sm:flex-row items-center sm:items-end gap-6 mb-8">
            <div className="h-32 w-32 shrink-0 rounded-2xl border-4 border-white bg-slate-50 flex items-center justify-center shadow-lg relative z-10 overflow-hidden -mt-16">
              <div className="absolute inset-0 bg-indigo-100/50"></div>
              <User className="h-16 w-16 text-indigo-600 relative z-10" />
            </div>
            
            <div className="text-center sm:text-right pb-2 flex-1 pt-4 sm:pt-0">
              <h2 className="text-2xl font-extrabold text-slate-900">{user.name}</h2>
              <div className="mt-1.5 flex items-center justify-center sm:justify-start gap-2 text-sm font-bold text-indigo-600">
                <ShieldCheck className="h-4 w-4" />
                {roleLabels[user.role] || user.role}
              </div>
            </div>
            
            <div className="pb-2">
              <button 
                onClick={() => setShowLogoutModal(true)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-50 px-6 text-sm font-bold text-rose-700 transition-all hover:bg-rose-100 hover:shadow-sm"
              >
                <LogOut className="h-4 w-4" />
                تسجيل الخروج
              </button>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
            {/* Code Field */}
            <div className="group relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-6 transition-all hover:border-indigo-100 hover:bg-white hover:shadow-md">
              <div className="absolute top-0 right-0 h-1 w-full bg-indigo-500 opacity-0 transition-opacity group-hover:opacity-100"></div>
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm text-slate-400 group-hover:text-indigo-600 transition-colors">
                  <Hash className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">كود المستخدم في النظام</p>
                  <p className="mt-1 text-lg font-black text-slate-900 font-mono tracking-wider" dir="ltr">{user.code}</p>
                </div>
              </div>
            </div>

            {/* Email Field */}
            <div className="group relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-6 transition-all hover:border-indigo-100 hover:bg-white hover:shadow-md">
              <div className="absolute top-0 right-0 h-1 w-full bg-indigo-500 opacity-0 transition-opacity group-hover:opacity-100"></div>
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm text-slate-400 group-hover:text-indigo-600 transition-colors">
                  <Mail className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">البريد الإلكتروني المعتمد</p>
                  <p className="mt-1 text-base font-bold text-slate-900">{user.email}</p>
                </div>
              </div>
            </div>

            {/* Role/Permissions Details */}
            <div className="group relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-6 transition-all hover:border-emerald-100 hover:bg-white hover:shadow-md md:col-span-2">
              <div className="absolute top-0 right-0 h-1 w-full bg-emerald-500 opacity-0 transition-opacity group-hover:opacity-100"></div>
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm text-slate-400 group-hover:text-emerald-600 transition-colors">
                  <Shield className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500">مستوى الصلاحيات</p>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    أنت مسجل في النظام كـ <span className="text-emerald-600">{roleLabels[user.role] || user.role}</span>.
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-500 leading-relaxed max-w-2xl">
                    {user.role === 'Admin' && 'لديك صلاحيات كاملة للتحكم في كافة إعدادات النظام، الموظفين، القيود المحاسبية، والشيكات.'}
                    {user.role === 'Accountant' && 'لديك صلاحيات لإدارة القيود المحاسبية، الحسابات البنكية، الخزائن، وتسوية العهد.'}
                    {user.role === 'Engineer' && 'تقتصر صلاحياتك على متابعة العهدة الشخصية وتقديم تسويات المصروفات الخاصة بك.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 mb-6">
              <AlertTriangle className="h-8 w-8 text-rose-600" />
            </div>
            
            <h2 className="text-2xl font-black text-center text-slate-900 mb-2">تسجيل الخروج؟</h2>
            <p className="text-center text-sm font-semibold text-slate-500 mb-8">
              هل أنت متأكد أنك تريد تسجيل الخروج من النظام المالي؟ ستحتاج لإدخال بريدك وكلمة المرور في المرة القادمة.
            </p>
            
            <div className="flex gap-3">
              <button 
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 h-12 rounded-xl bg-slate-100 text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors"
              >
                تراجع
              </button>
              <button 
                onClick={handleLogout}
                className="flex-1 h-12 rounded-xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700 shadow-lg shadow-rose-200 transition-all active:scale-95"
              >
                نعم، تسجيل الخروج
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
