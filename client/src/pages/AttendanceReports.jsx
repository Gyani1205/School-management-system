import ReportShell from '../components/ReportShell.jsx';
import { Async, Stats, Table } from '../components/ui.jsx';
import { useFetch } from '../utils/useFetch.js';
import { useReportFilters } from '../utils/useReportFilters.js';
import { day, percent, today } from '../utils/format.js';

const VIEWS = { percentage: 'Attendance percentage', absences: 'Absences', comparison: 'Section comparison' };
const ENDPOINTS = { percentage: 'percentage', absences: 'absences', comparison: 'section-comparison' };
const defaults = (view = 'percentage') => ({ view, startDate: today(), endDate: today() });

const sectionColumns = [
  { label: 'Section', render: (s) => s.name },
  { label: 'Present', right: true, render: (s) => s.present },
  { label: 'Absent', right: true, render: (s) => s.absent },
  { label: 'Days marked', right: true, render: (s) => s.daysMarked },
  { label: 'Attendance', right: true, render: (s) => <span className="font-semibold">{percent(s.percentage)}</span> },
];

export default function AttendanceReports() {
  const [filters, update] = useReportFilters(defaults);
  const { view, startDate, endDate, sectionId } = filters;
  const comparing = view === 'comparison';
  const report = useFetch(ENDPOINTS[view] ? `/reports/attendance/${ENDPOINTS[view]}` : null, {
    startDate, endDate, ...(sectionId && !comparing && { sectionId }),
  });

  return (
    <ReportShell title={VIEWS[view] || 'Unknown report'} subtitle={`${day(startDate)} to ${day(endDate)}`} views={VIEWS}
      filters={filters} dates showSection={!comparing}
      onChange={(next) => update(next.view === 'comparison' ? { ...next, sectionId: '' } : next)}>
      <Async state={report}>
        {(data) => comparing ? (
          <Table rows={data.sections} rowKey={(s) => s.sectionId} columns={sectionColumns} empty="No attendance was marked in this period." />
        ) : (
          <div className="space-y-5">
            <Stats items={[['Attendance', percent(data.percentage)], ['Present entries', data.present], ['Absent entries', data.absent], view === 'absences' ? ['Students absent', data.absentStudents] : ['Days marked', data.daysMarked]]} />
            <Table rows={data.bySection} rowKey={(s) => s.sectionId} columns={sectionColumns} />
            {view === 'absences' ? (
              <Table rows={data.records} rowKey={(r) => `${r.studentId}-${r.date}`} empty="No absences recorded in this period." columns={[
                { label: 'Date', render: (r) => day(r.date) },
                { label: 'Student', render: (r) => r.student },
                { label: 'Roll no.', render: (r) => r.rollNo },
                { label: 'Section', render: (r) => r.section },
              ]} />
            ) : (
              <Table rows={data.byDate} rowKey={(d) => d.date} empty="No attendance was marked in this period." columns={[
                { label: 'Date', render: (d) => day(d.date) },
                { label: 'Present', right: true, render: (d) => d.present },
                { label: 'Absent', right: true, render: (d) => d.absent },
                { label: 'Attendance', right: true, render: (d) => percent(d.percentage) },
              ]} />
            )}
          </div>
        )}
      </Async>
    </ReportShell>
  );
}
