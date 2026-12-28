import { Link } from 'react-router-dom';
import PaymentTable from '../components/PaymentTable.jsx';
import ReportShell from '../components/ReportShell.jsx';
import { Async, Field, Stats, Table } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { useReportFilters } from '../utils/useReportFilters.js';
import { day, money, monthStart, today } from '../utils/format.js';

const VIEWS = { collected: 'Fees collected', outstanding: 'Outstanding fees', unpaid: 'Students who have not paid', comparison: 'This month vs last month' };
const ENDPOINTS = { collected: 'collected', outstanding: 'outstanding', unpaid: 'unpaid-students', comparison: 'monthly-comparison' };
const defaults = (view = 'collected') => ({
  view,
  ...(view === 'collected' && { startDate: monthStart(), endDate: today() }),
  ...(view === 'comparison' && { asOf: today() }),
});

const studentColumns = [
  { label: 'Student', render: (s) => <Link className="link" to={`/admin/fees/students/${s.id}`}>{s.name}</Link> },
  { label: 'Section', render: (s) => s.section },
  { label: 'Total fee', right: true, render: (s) => money(s.totalFee) },
  { label: 'Paid', right: true, render: (s) => money(s.paid) },
  { label: 'Balance', right: true, render: (s) => money(s.balance) },
];

export default function FeeReports() {
  const [filters, update] = useReportFilters(defaults);
  const { view, startDate, endDate, sectionId, asOf } = filters;
  const params = {
    ...(view === 'collected' && { startDate, endDate }),
    ...(view === 'comparison' && { asOf }),
    ...(sectionId && { sectionId }),
  };
  const report = useFetch(ENDPOINTS[view] ? `/reports/fees/${ENDPOINTS[view]}` : null, params);

  const subtitle =
    view === 'collected' ? `Payments dated ${day(startDate || monthStart())} to ${day(endDate || today())}`
      : view === 'comparison' ? 'Month to date against the whole of the previous month'
        : 'As of now';

  return (
    <ReportShell title={VIEWS[view] || 'Unknown report'} subtitle={subtitle} views={VIEWS} filters={filters}
      dates={view === 'collected'} showSection
      onChange={(next) => update(next.view ? { startDate: '', endDate: '', asOf: '', ...defaults(next.view) } : next)}>
      {view === 'comparison' && (
        <Field label="Compare as of" className="mb-4 max-w-56">
          <input type="date" className="input" value={asOf} onChange={(e) => e.target.value && update({ asOf: e.target.value })} />
        </Field>
      )}
      <Async state={report}>{(data) => <Body view={view} data={data} />}</Async>
    </ReportShell>
  );
}

function SectionTotals({ rows, columns }) {
  return <Table rows={rows} rowKey={(s) => s.sectionId} columns={[{ label: 'Section', render: (s) => s.name }, ...columns]} />;
}

function Body({ view, data }) {
  if (view === 'collected') {
    return (
      <div className="space-y-5">
        <Stats items={[['Collected', money(data.total)], ['Payments', data.paymentCount]]} />
        <SectionTotals rows={data.bySection} columns={[{ label: 'Collected', right: true, render: (s) => money(s.total) }]} />
        <PaymentTable rows={data.payments} empty="No payments in this period." />
      </div>
    );
  }
  if (view === 'outstanding') {
    return (
      <div className="space-y-5">
        <Stats items={[['Outstanding', money(data.outstanding)], ['Fees assigned', money(data.totalFee)], ['Paid', money(data.totalPaid)], ['Students with a balance', data.studentsWithBalance]]} />
        <SectionTotals rows={data.bySection} columns={[
          { label: 'Assigned', right: true, render: (s) => money(s.totalFee) },
          { label: 'Paid', right: true, render: (s) => money(s.totalPaid) },
          { label: 'Outstanding', right: true, render: (s) => money(s.outstanding) },
        ]} />
        <Table rows={data.students} rowKey={(s) => s.id} columns={studentColumns} empty="Nothing is outstanding." />
      </div>
    );
  }
  if (view === 'unpaid') {
    return (
      <div className="space-y-5">
        <Stats items={[['Students with no payment', data.count], ['Total unpaid amount', money(data.totalUnpaid)]]} />
        <Table rows={data.students} rowKey={(s) => s.id} columns={studentColumns} empty="Every student has paid something." />
      </div>
    );
  }
  const previous = (id) => data.previous.bySection.find((s) => s.sectionId === id)?.total;
  return (
    <div className="space-y-5">
      <Stats items={[['This month', money(data.current.total)], ['Last month', money(data.previous.total)], ['Difference', money(data.difference)], ['Change', data.percentChange === null ? 'No base' : `${data.percentChange}%`]]} />
      <SectionTotals rows={data.current.bySection} columns={[
        { label: 'This month', right: true, render: (s) => money(s.total) },
        { label: 'Last month', right: true, render: (s) => money(previous(s.sectionId)) },
      ]} />
      <h2 className="font-semibold text-navy">Payments this month</h2>
      <PaymentTable rows={data.current.payments} />
      <h2 className="font-semibold text-navy">Payments last month</h2>
      <PaymentTable rows={data.previous.payments} />
    </div>
  );
}
