'use client';

import { Printer } from 'lucide-react';

const BANK_ACCOUNT_NUMBER = '106065748578';

export default function PrintReportWrapper({ children, selectedAccount, periodLabel = '', summary = {} }) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="print-report-root">
      <div className="no-print mb-4 flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-panel md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-950">تقرير كشف الحساب</h2>
          <p className="mt-1 text-sm text-slate-500">نسخة تفاعلية وقابلة للطباعة بصيغة A4.</p>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-slate-950 px-5 text-sm font-bold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          طباعة كشف الحساب
        </button>
      </div>

      <div className="print-page rounded-md print:rounded-none">
        <header className="print-only hidden border-b-2 border-emerald-700 pb-4 print:block">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="mt-1 text-sm font-bold text-slate-600">أوميجا للمقاولات والتجارة</p>
              <p className="mt-2 text-sm text-slate-700">رقم الحساب البنكي: <span dir="ltr" className="font-black">{BANK_ACCOUNT_NUMBER}</span></p>
            </div>
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border-2 border-slate-950 bg-white p-1">
              <img src="/logo/logo33.png" alt="Omega Logo" className="h-full w-full object-contain" />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div>
              <span className="font-bold text-slate-500">الحساب:</span>{' '}
              <span className="font-black text-slate-950">{selectedAccount?.name || 'غير محدد'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500">كود الحساب:</span>{' '}
              <span dir="ltr" className="font-black text-slate-950">{selectedAccount?.code || '-'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500">الفترة:</span>{' '}
              <span className="font-black text-slate-950">{periodLabel || '-'}</span>
            </div>
          </div>
          {/* Print-only opening/closing balance row */}
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm">
            <div>
              <span className="font-bold text-emerald-700">الرصيد الافتتاحي:</span>{' '}
              <span dir="ltr" className="font-black text-slate-950">{summary.openingBalanceLabel || 'EGP 0.00'}</span>
            </div>
            <div>
              <span className="font-bold text-emerald-700">الرصيد الختامي:</span>{' '}
              <span dir="ltr" className="font-black text-slate-950">{summary.closingBalanceLabel || 'EGP 0.00'}</span>
            </div>
          </div>
        </header>

        {children}
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }

          html,
          body {
            background: #ffffff !important;
          }

          body * {
            visibility: hidden;
          }

          .print-report-root,
          .print-report-root * {
            visibility: visible;
          }

          .print-report-root {
            position: absolute;
            inset: 0;
            width: 100%;
            background: #ffffff !important;
          }

          aside,
          nav,
          .no-print,
          .statement-controls,
          .statement-header {
            display: none !important;
          }

          .print-only {
            display: block !important;
          }

          .print-page {
            box-shadow: none !important;
            border: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }

          .statement-table {
            margin-top: 16px !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          table {
            width: 100% !important;
            border-collapse: collapse !important;
            page-break-inside: auto;
            font-size: 10px !important;
          }

          thead {
            display: table-header-group;
          }

          tfoot {
            display: table-footer-group;
          }

          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }

          th,
          td {
            border: 1px solid #d1d5db !important;
            padding: 6px !important;
            color: #111827 !important;
          }

          thead th {
            background: #047857 !important;
            color: #ffffff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}
