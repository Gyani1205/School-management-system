import { Link, useSearchParams } from 'react-router-dom';
import { Async, Field, PageHeader, SectionSelect, Stats, Table } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { money } from '../utils/format.js';

export default function FeeDashboard() {
  const [params, setParams] = useSearchParams();
  const sectionId = params.get('sectionId') || '';
  const search = params.get('search') || '';
  const sections = useFetch('/sections');
  const summary = useFetch('/fees/summary');
  const students = useFetch('/fees/students', { ...(sectionId && { sectionId }), ...(search && { search }) });
  const change = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader title="Fees" subtitle="Balance is total fee minus all recorded payments." />
      <Async state={summary}>
        {(s) => <Stats items={[['Students', s.totalStudents], ['Fees assigned', money(s.totalFee)], ['Fees collected', money(s.totalPaid)], ['Outstanding', money(s.outstanding)]]} />}
      </Async>
      <div className="my-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <Field label="Search student"><input className="input" value={search} maxLength={100} placeholder="Name" onChange={(e) => change('search', e.target.value)} /></Field>
        <Field label="Section"><SectionSelect sections={sections.data} value={sectionId} allLabel="All sections" onChange={(v) => change('sectionId', v)} /></Field>
      </div>
      <Async state={students}>
        {(rows) => (
          <Table rows={rows} rowKey={(s) => s.id} empty="No students match these filters." columns={[
            { label: 'Student', render: (s) => <Link className="link" to={`/admin/fees/students/${s.id}`}>{s.name}</Link> },
            { label: 'Section', render: (s) => s.section },
            { label: 'Total fee', right: true, render: (s) => money(s.totalFee) },
            { label: 'Paid', right: true, render: (s) => money(s.paid) },
            { label: 'Balance', right: true, render: (s) => <span className="font-semibold">{money(s.balance)}</span> },
            { label: 'Action', right: true, render: (s) => <Link className="btn-quiet" to={`/admin/fees/students/${s.id}`}>Record payment</Link> },
          ]} />
        )}
      </Async>
    </>
  );
}
