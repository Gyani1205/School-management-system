import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import PaymentTable from '../components/PaymentTable.jsx';
import { Async, Field, PageHeader, Stats } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { money, today } from '../utils/format.js';

export default function StudentFee() {
  const { id } = useParams();
  const state = useFetch(`/fees/students/${id}`);
  const notify = useToast();
  const [total, setTotal] = useState('');
  const [payment, setPayment] = useState({ amount: '', paidOn: today() });
  const [busy, setBusy] = useState(false);

  const submit = async (event, request, message, reset) => {
    event.preventDefault();
    setBusy(true);
    try {
      await request();
      notify(message);
      reset();
      state.reload();
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link className="link text-sm" to="/admin/fees">Back to all students</Link>
      <Async state={state}>
        {(s) => (
          <div className="mt-3 space-y-6">
            <PageHeader title={s.name} subtitle={`${s.section}, roll number ${s.rollNo}`} />
            <Stats items={[['Total fee', money(s.totalFee)], ['Paid', money(s.paid)], ['Balance', money(s.balance)], ['Payments', s.paymentCount]]} />
            <div className="grid gap-4 md:grid-cols-2">
              <form className="card space-y-3 p-4" onSubmit={(e) => submit(e, () => api.put(`/fees/students/${id}`, { totalFee: Number(total) }), 'Total fee saved', () => setTotal(''))}>
                <h2 className="font-semibold text-navy">Set total fee</h2>
                <Field label="Total fee (₹)"><input type="number" min="0" step="0.01" required className="input" value={total} placeholder={s.totalFee ?? ''} onChange={(e) => setTotal(e.target.value)} /></Field>
                <button className="btn" disabled={busy}>Save total fee</button>
              </form>
              <form className="card space-y-3 p-4" onSubmit={(e) => submit(e, () => api.post('/payments', { studentId: s.id, amount: Number(payment.amount), paidOn: payment.paidOn }), 'Payment recorded', () => setPayment({ amount: '', paidOn: today() }))}>
                <h2 className="font-semibold text-navy">Record payment</h2>
                {s.balance > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Amount (₹)"><input type="number" min="0.01" max={s.balance} step="0.01" required className="input" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} /></Field>
                      <Field label="Payment date"><input type="date" required max={today()} className="input" value={payment.paidOn} onChange={(e) => setPayment({ ...payment, paidOn: e.target.value })} /></Field>
                    </div>
                    <button className="btn" disabled={busy}>Record payment</button>
                  </>
                ) : (
                  <p className="text-sm text-slate-600">{s.totalFee === null ? 'Set a total fee first.' : 'Nothing is outstanding.'}</p>
                )}
              </form>
            </div>
            <section>
              <h2 className="mb-2 font-semibold text-navy">Payment history</h2>
              <PaymentTable rows={s.payments} showStudent={false} />
            </section>
          </div>
        )}
      </Async>
    </>
  );
}
