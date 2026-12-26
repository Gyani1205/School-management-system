import { useSearchParams } from 'react-router-dom';
import PaymentTable from '../components/PaymentTable.jsx';
import { Async, Field, PageHeader, SectionSelect } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';

export default function Payments() {
  const [params, setParams] = useSearchParams();
  const sectionId = params.get('sectionId') || '';
  const sections = useFetch('/sections');
  const payments = useFetch('/payments', sectionId ? { sectionId } : {});

  return (
    <>
      <PageHeader title="Payment history" subtitle="Every recorded payment, newest first." />
      <Field label="Section" className="mb-4 max-w-56">
        <SectionSelect sections={sections.data} value={sectionId} allLabel="All sections" onChange={(v) => setParams(v ? { sectionId: v } : {})} />
      </Field>
      <Async state={payments}>{(rows) => <PaymentTable rows={rows} />}</Async>
    </>
  );
}
