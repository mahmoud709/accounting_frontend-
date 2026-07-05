import { Cairo } from 'next/font/google';
import Providers from '@/store/Providers';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  display: 'swap',
  variable: '--font-cairo',
});

export const metadata = {
  title: 'أوميجا للحسابات وإدارة المقاولات',
  description: 'واجهة العمليات المالية ونظام ERP للمقاولات باللغة العربية.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={cairo.className} suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
