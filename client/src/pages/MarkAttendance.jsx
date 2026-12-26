import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { Async, Field, PageHeader, SectionSelect, Table } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { day, today } from '../utils/format.js';

export default function MarkAttendance() {
  const [params, setParams] = useSearchParams();
  const sections = useFetch('/sections');
  const sectionId = params.get('sectionId') || sections.data?.[0]?.id || '';
  const date = params.get('date') || today();
  const sheet = useFetch(sectionId ? '/attendance' : null, { sectionId, date });
  const [marks, setMarks] = useState({});
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  useEffect(() => {
    setMarks(Object.fromEntries((sheet.data?.students ?? []).filter((s) => s.status).map((s) => [s.id, s.status])));
  }, [sheet.data]);

  const change = (next) => setParams({ sectionId, date, ...next });
  const students = sheet.data?.students ?? [];
  const unmarked = students.filter((s) => !marks[s.id]).length;
  const alreadySaved = students.some((s) => s.status);

  const save = async () => {
    setBusy(true);
    try {
      await api.post('/attendance', {
        sectionId: Number(sectionId),
        date,
        records: students.map((s) => ({ studentId: s.id, status: marks[s.id] })),
      });
      notify(`Attendance saved for ${day(date)}`);
      sheet.reload();
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (student) => (
    <div className="inline-flex overflow-hidden rounded-md border border-slate-300" role="group" aria-label={`Attendance for ${student.name}`}>
      {[['PRESENT', 'Present', 'bg-emerald-700'], ['ABSENT', 'Absent', 'bg-red-700']].map(([value, label, colour]) => (
        <button key={value} aria-pressed={marks[student.id] === value} onClick={() => setMarks({ ...marks, [student.id]: value })}
          className={`px-3 py-1.5 text-sm font-medium ${marks[student.id] === value ? `${colour} text-white` : 'bg-white text-slate-600 hover:bg-slate-100'}`}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Mark attendance" subtitle={alreadySaved ? 'Already saved for this date. Saving again updates it.' : 'Not yet saved for this date.'} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[14rem_12rem_auto] sm:items-end">
        <Field label="Section"><SectionSelect sections={sections.data} value={sectionId} onChange={(v) => change({ sectionId: v })} /></Field>
        <Field label="Date"><input type="date" className="input" value={date} max={today()} onChange={(e) => e.target.value && change({ date: e.target.value })} /></Field>
        <button className="btn-quiet sm:justify-self-end" disabled={!students.length} onClick={() => setMarks(Object.fromEntries(students.map((s) => [s.id, 'PRESENT'])))}>
          Mark all present
        </button>
      </div>
      <Async state={sections.error ? sections : sheet}>
        {() => (
          <>
            <Table rows={students} rowKey={(s) => s.id} empty="This section has no students." columns={[
              { label: 'Roll no.', render: (s) => s.rollNo },
              { label: 'Student', render: (s) => <span className="font-medium">{s.name}</span> },
              { label: 'Attendance', right: true, render: toggle },
            ]} />
            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              {unmarked > 0 && <span className="text-sm text-slate-600">{unmarked} still to mark</span>}
              <button className="btn" disabled={busy || unmarked > 0 || !students.length} onClick={save}>{busy ? 'Saving…' : 'Save attendance'}</button>
            </div>
          </>
        )}
      </Async>
    </>
  );
}
