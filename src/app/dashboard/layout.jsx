'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, BookOpenCheck, ClipboardList, FileText, LayoutDashboard, ReceiptText, WalletCards, Users, BookText, User, Menu, X } from 'lucide-react';
import SidebarSwitcher from '@/components/layout/SidebarSwitcher';

const navigationItems = [
  { label: 'لوحة التحكم', href: '/dashboard', icon: LayoutDashboard },
  { label: 'دليل الحسابات', href: '/dashboard/accounts', icon: BookOpenCheck },
  { label: 'إدخال قيد جديد', href: '/dashboard/transactions/new', icon: ClipboardList },
  { label: 'سجل المعاملات', href: '/dashboard/transactions', icon: BarChart3 },
  { label: 'محفظة الشيكات', href: '/dashboard/checks', icon: BookText },
  { label: 'كشوفات العملاء', href: '/dashboard/contacts', icon: Users },
  { label: 'حركة الخزينة', href: '/dashboard/treasury', icon: ReceiptText },
  { label: 'كشف الحساب', href: '/dashboard/reports', icon: FileText },
  { label: 'إدارة العهد النقدية', href: '/dashboard/custody', icon: WalletCards },
];

export default function DashboardLayout({ children }) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-ink" dir="rtl">
      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-md bg-white p-0.5 border border-slate-200">
            <img src="/logo/logo33.png" alt="Omega Logo" className="h-full w-full object-contain" />
          </span>
          <p className="text-sm font-bold text-ink">أوميجا ERP</p>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 -mr-2 text-slate-600 hover:bg-slate-100 rounded-md"
        >
          {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div className="grid min-h-screen lg:grid-cols-[280px_1fr]">
        {/* Sidebar */}
        <aside className={`
          fixed inset-y-0 right-0 z-20 w-[280px] bg-white border-l border-slate-200 transform transition-transform duration-200 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
          ${isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full'}
        `}>
          <div className="flex h-full flex-col overflow-y-auto">
            <div className="hidden lg:flex items-center gap-3 border-b border-slate-200 px-5 py-5">
              <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-md bg-white p-1 border border-slate-200">
                <img src="/logo/logo33.png" alt="Omega Logo" className="h-full w-full object-contain" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">أوميجا ERP</p>
                <p className="text-xs font-medium text-slate-500">إدارة مالية للمقاولات</p>
              </div>
            </div>

            <div className="mt-4 lg:mt-0">
              <SidebarSwitcher />
            </div>

            <nav className="flex-1 px-3 py-3 lg:p-4 space-y-1" aria-label="تنقل لوحة التحكم">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition ${
                      isActive 
                      ? 'bg-indigo-50 text-indigo-700' 
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    <Icon className={`h-4 w-4 flex-none ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-4">
              <Link
                href="/dashboard/profile"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition ${
                  pathname === '/dashboard/profile'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <User className={`h-4 w-4 flex-none ${pathname === '/dashboard/profile' ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span>الملف الشخصي</span>
              </Link>
            </div>
          </div>
        </aside>

        {/* Mobile overlay */}
        {isMobileMenuOpen && (
          <div 
            className="fixed inset-0 bg-slate-900/50 z-10 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        <main className="min-w-0 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
