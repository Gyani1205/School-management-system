import { Link } from 'react-router-dom';
import { Table } from './ui.jsx';
import { day, money } from '../utils/format.js';

export default function PaymentTable({ rows, showStudent = true, empty = 'No payments recorded.' }) {
  const studentColumns = [
    { label: 'Student', render: (p) => <Link className="link" to={`/admin/fees/students/${p.studentId}`}>{p.student}</Link> },
    { label: 'Section', render: (p) => p.section },
  ];
  return (
    <Table rows={rows} rowKey={(p) => p.id} empty={empty} columns={[
      { label: 'Paid on', render: (p) => day(p.paidOn) },
      ...(showStudent ? studentColumns : []),
      { label: 'Recorded by', render: (p) => p.recordedBy },
      { label: 'Amount', right: true, render: (p) => <span className="font-semibold">{money(p.amount)}</span> },
    ]} />
  );
}
