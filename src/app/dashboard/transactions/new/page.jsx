import NewTransactionForm from '@/components/transactions/NewTransactionForm';

export default function NewTransactionPage() {
  return (
    <section className="mx-auto max-w-7xl">
      <div className="rounded-md border border-slate-200 bg-white p-5 shadow-panel lg:p-6">
        <NewTransactionForm />
      </div>
    </section>
  );
}
