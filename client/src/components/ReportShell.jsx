import { useToast } from '../context/ToastContext.jsx';
import { useFetch } from '../utils/useFetch.js';
import { Field, PageHeader, SectionSelect } from './ui.jsx';

/** Shared header and filter bar. Every filter lives in the URL, so copying the address shares the report. */
export default function ReportShell({ title, subtitle, views, filters, onChange, dates, showSection, children }) {
  const sections = useFetch('/sections');
  const notify = useToast();
  const copy = () =>
    navigator.clipboard.writeText(window.location.href)
      .then(() => notify('Report link copied'))
      .catch(() => notify('Copy the address from the browser bar', 'error'));

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        <button className="btn-quiet" onClick={copy}>Copy link</button>
      </PageHeader>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Report">
          <select className="input" value={filters.view} onChange={(e) => onChange({ view: e.target.value })}>
            {Object.entries(views).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {dates && ['startDate', 'endDate'].map((key) => (
          <Field key={key} label={key === 'startDate' ? 'From' : 'To'}>
            <input type="date" className="input" value={filters[key] || ''} onChange={(e) => e.target.value && onChange({ [key]: e.target.value })} />
          </Field>
        ))}
        {showSection && (
          <Field label="Section">
            <SectionSelect sections={sections.data} value={filters.sectionId || ''} allLabel="All sections" onChange={(v) => onChange({ sectionId: v })} />
          </Field>
        )}
      </div>
      {children}
    </>
  );
}
