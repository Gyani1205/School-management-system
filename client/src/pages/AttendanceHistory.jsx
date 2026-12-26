import { Link, useSearchParams } from 'react-router-dom';
import { Async, Field, PageHeader, SectionSelect, Table } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { day, today } from '../utils/format.js';

export default function AttendanceHistory() {
  const [params, setParams] = useSearchParams();
  const sections = useFetch('/sections');
  const sectionId = params.get('sectionId') || sections.data?.[0]?.id || '';
  const date = params.get('date') || '';
  const history = useFetch(sectionId ? '/attendance/history' : null, { sectionId });
  const sheet = useFetch(sectionId && date ? '/attendance' : null, { sectionId, date });
  const change = (next) => setParams({ sectionId, ...(date && { date }), ...next });

  return (
    <>
      <PageHeader title="Attendance history" subtitle="Pick a date to see who was present." />
      <div className="mb-4 grid gap-3 sm:grid-cols-[14rem_12rem]">
        <Field label="Section"><SectionSelect sections={sections.data} value={sectionId} onChange={(v) => change({ sectionId: v })} /></Field>
        <Field label="Date"><input type="date" className="input" value={date} max={today()} onChange={(e) => change({ date: e.target.value })} /></Field>
      </div>
      {date && (
        <section className="mb-6">
          <div className="mb-2 flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold text-navy">{day(date)}</h2>
            <Link className="link text-sm" to={`/attendance?sectionId=${sectionId}&date=${date}`}>Edit this date</Link>
          </div>
          <Async state={sheet}>
            {(data) => (
              <Table rows={data.students} rowKey={(s) => s.id} columns={[
                { label: 'Roll no.', render: (s) => s.rollNo },
                { label: 'Student', render: (s) => s.name },
                { label: 'Status', right: true, render: (s) => <span className={s.status === 'ABSENT' ? 'font-semibold text-red-700' : s.status ? 'text-emerald-700' : 'text-slate-400'}>{s.status === 'PRESENT' ? 'Present' : s.status === 'ABSENT' ? 'Absent' : 'Not marked'}</span> },
              ]} />
            )}
          </Async>
        </section>
      )}
      <Async state={history}>
        {(rows) => (
          <Table rows={rows} rowKey={(r) => r.date} empty="No attendance has been saved for this section." columns={[
            { label: 'Date', render: (r) => <button className="link" onClick={() => change({ date: r.date })}>{day(r.date)}</button> },
            { label: 'Present', right: true, render: (r) => r.present },
            { label: 'Absent', right: true, render: (r) => r.absent },
          ]} />
        )}
      </Async>
    </>
  );
}
