import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Async, PageHeader, Stats } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { money, percent, today, day } from '../utils/format.js';

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} subtitle={day(today())} />
      {user.role === 'SUPER_ADMIN' && <AdminOverview />}
      {user.role === 'TEACHER' && <TeacherOverview />}
    </>
  );
}

function AdminOverview() {
  const summary = useFetch('/fees/summary');
  const attendance = useFetch('/reports/attendance/percentage', { startDate: today(), endDate: today() });

  return (
    <div className="space-y-6">
      <Async state={summary}>
        {(s) => (
          <>
            <Stats items={[['Students', s.totalStudents], ['Fees assigned', money(s.totalFee)], ['Fees collected', money(s.totalPaid)], ['Outstanding', money(s.outstanding)]]} />
            <div className="card p-4">
              <p className="mb-2 text-sm font-medium">{s.totalFee ? Math.round((s.totalPaid / s.totalFee) * 100) : 0}% of assigned fees collected</p>
              <progress className="h-3 w-full accent-blue" value={s.totalPaid} max={s.totalFee || 1} />
            </div>
          </>
        )}
      </Async>
      <Async state={attendance}>
        {(a) => (
          <div className="card p-4">
            <h2 className="font-semibold text-navy">Today’s attendance</h2>
            <ul className="mt-2 divide-y divide-rule text-sm">
              {a.bySection.map((s) => (
                <li key={s.sectionId} className="flex justify-between py-2"><span>{s.name}</span><span className="font-semibold">{percent(s.percentage)}</span></li>
              ))}
            </ul>
          </div>
        )}
      </Async>
      <div className="flex flex-wrap gap-3">
        <Link className="btn" to="/admin/chat">Ask a question</Link>
        <Link className="btn-quiet" to="/admin/fees">Record a payment</Link>
      </div>
    </div>
  );
}

function TeacherOverview() {
  const sections = useFetch('/sections');
  return (
    <Async state={sections}>
      {(list) => list.length === 0 ? <p className="card p-6 text-sm">No sections are assigned to you yet.</p> : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((s) => (
            <li key={s.id} className="card p-5">
              <h2 className="text-lg font-semibold text-navy">{s.name}</h2>
              <p className="text-sm text-slate-600">{s.studentCount} students</p>
              <div className="mt-4 flex gap-2">
                <Link className="btn" to={`/attendance?sectionId=${s.id}`}>Mark attendance</Link>
                <Link className="btn-quiet" to={`/attendance/history?sectionId=${s.id}`}>History</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Async>
  );
}
