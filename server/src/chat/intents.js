// One handler per intent: call an MCP tool, then phrase exactly what it returned.
import { capped, day, money, percent, period, plural } from './formatter.js';

const reportLink = (path, params) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined));
  return { url: `${path}?${query}`, label: 'View full report' };
};
const feeLink = (view, params = {}) => reportLink('/admin/fees/reports', { view, ...params });
const attendanceLink = (view, params) => reportLink('/admin/attendance/reports', { view, ...params });
const scope = (section) => (section ? ` for ${section.name}` : '');

async function collected(tools, { range, asksStudents, superlative }, section) {
  const params = { ...range, sectionId: section?.id };
  const report = await tools.call('get_fees_collected', params);
  const allTime = range.startDate === '2000-01-01';
  let breakdown = report.bySection.map((s) => `${s.name}: ${money(s.total)}`);
  if (asksStudents) breakdown = breakdown.concat(report.payments.map((p) => `${p.student} (${p.section}): ${money(p.amount)} on ${day(p.paidOn)}`));
  let lead = '';
  if (superlative && report.total > 0) {
    const lowest = ['lowest', 'least', 'worst', 'poorest'].includes(superlative);
    const values = report.bySection.map((s) => s.total);
    const target = lowest ? Math.min(...values) : Math.max(...values);
    const names = report.bySection.filter((s) => s.total === target).map((s) => s.name);
    lead = `${names.join(' and ')} collected the ${lowest ? 'least' : 'most'}. `;
  }
  const when = allTime ? `up to ${day(range.endDate)}` : period(range);
  return {
    text: `${lead}${money(report.total)} was collected${scope(section)} ${when}, across ${plural(report.paymentCount, 'payment')}.`,
    breakdown: capped(breakdown),
    link: feeLink('collected', params),
  };
}

async function outstanding(tools, { asksStudents, superlative }, section) {
  const params = { sectionId: section?.id };
  const report = await tools.call('get_outstanding_fees', params);
  let breakdown = report.bySection.map(
    (s) => `${s.name}: ${money(s.outstanding)} due (${money(s.totalPaid)} paid of ${money(s.totalFee)})`,
  );
  if (asksStudents) breakdown = breakdown.concat(report.students.map((s) => `${s.name} (${s.section}): ${money(s.balance)}`));
  let lead = '';
  if (superlative && report.outstanding > 0) {
    const lowest = ['lowest', 'least', 'best'].includes(superlative);
    const values = report.bySection.map((s) => s.outstanding);
    const target = lowest ? Math.min(...values) : Math.max(...values);
    const names = report.bySection.filter((s) => s.outstanding === target).map((s) => s.name);
    lead = `${names.join(' and ')} has the ${lowest ? 'least' : 'most'} due. `;
  }
  const missing = report.studentsWithoutFee
    ? ` ${plural(report.studentsWithoutFee, 'student')} with no fee set are not included.`
    : '';
  return {
    text: `${lead}${money(report.outstanding)} is still due${scope(section)}, from ${plural(report.studentsWithBalance, 'student')}.${missing}`,
    breakdown: capped(breakdown),
    link: feeLink('outstanding', params),
  };
}

async function unpaid(tools, _query, section) {
  const params = { sectionId: section?.id };
  const report = await tools.call('get_unpaid_students', params);
  const excluded = report.studentsWithoutFee ? ` (excludes ${plural(report.studentsWithoutFee, 'student')} with no fee set)` : '';
  return {
    text: report.count
      ? `${plural(report.count, 'student')}${scope(section)} ${report.count === 1 ? 'has' : 'have'} not paid anything yet.`
      : `Every student${scope(section)} with a fee to pay has made at least one payment.`,
    breakdown: capped(
      report.students.map((s) => `${s.name} (${s.section}, ${s.rollNo}): ${s.totalFee === null ? 'fee not set' : `${money(s.balance)} due`}`),
    ),
    total: report.count ? `Total unpaid amount: ${money(report.totalUnpaid)}${excluded}` : null,
    link: feeLink('unpaid', params),
  };
}

async function monthly(tools, _query, section) {
  const report = await tools.call('get_monthly_fee_comparison', { sectionId: section?.id });
  const { current, previous, difference, percentChange } = report;
  const change = difference === 0
    ? 'the same as'
    : `${money(Math.abs(difference))}${percentChange === null ? '' : ` (${Math.abs(percentChange)}%)`} ${difference > 0 ? 'more' : 'less'} than`;
  return {
    text: `${money(current.total)} has been collected${scope(section)} this month (${day(current.startDate)} to ${day(current.endDate)}), ${change} last month's ${money(previous.total)}. This month is still month-to-date; last month is the full month.`,
    breakdown: current.bySection.map(
      (s) => `${s.name}: ${money(s.total)} this month, ${money(previous.bySection.find((p) => p.sectionId === s.sectionId).total)} last month`,
    ),
    link: feeLink('comparison', { asOf: report.asOf, sectionId: section?.id }),
  };
}

/** Says so when attendance is incomplete, so a gap is never read as "nobody was absent". */
function coverage(range, sections) {
  if (range.startDate !== range.endDate) return '';
  const incomplete = sections.filter((s) => s.marked < s.studentCount);
  return incomplete.length
    ? ` Attendance is incomplete: ${incomplete.map((s) => `${s.name} has ${s.marked} of ${s.studentCount} students marked`).join(', ')}.`
    : '';
}

const withStudentCounts = (bySection, allSections) =>
  bySection.map((s) => ({ ...s, studentCount: allSections.find((a) => a.id === s.sectionId).studentCount }));

async function percentage(tools, { range, asksCount }, section, allSections) {
  const params = { ...range, sectionId: section?.id };
  const report = await tools.call('get_attendance_percentage', params);
  const link = attendanceLink('percentage', params);
  if (!report.marked) return { text: `No attendance was marked${scope(section)} ${period(range)}, so there is no figure to report.`, breakdown: [], link };
  const counts = `${report.present} present out of ${report.marked} marked entries`;
  return {
    text:
      (asksCount
        ? `There were ${counts}${scope(section)} ${period(range)} (${report.percentage}% attendance).`
        : `Attendance${scope(section)} was ${report.percentage}% ${period(range)}: ${counts}, over ${plural(report.daysMarked, 'marked day')}.`) +
      coverage(range, withStudentCounts(report.bySection, allSections)),
    breakdown: report.bySection.map((s) => `${s.name}: ${s.marked ? `${s.percentage}% (${s.present}/${s.marked})` : 'not marked'}`),
    link,
  };
}

async function absences(tools, { range, asksStudents, asksCount }, section, allSections) {
  const params = { ...range, sectionId: section?.id };
  const report = await tools.call('get_absences', params);
  const link = attendanceLink('absences', params);
  if (!report.marked) return { text: `No attendance was marked${scope(section)} ${period(range)}, so I can't say how many were absent.`, breakdown: [], link };
  const single = range.startDate === range.endDate;
  const students = `${plural(report.absentStudents, single ? 'student' : 'different student')} ${report.absentStudents === 1 ? 'was' : 'were'} absent`;
  const listed = asksStudents || !asksCount ? report.records.map((r) => `${r.student} (${r.section})${single ? '' : ` on ${day(r.date)}`}`) : [];
  return {
    text: `${students}${scope(section)} ${period(range)}${single ? '' : `, ${plural(report.absent, 'absence')} in total`}.${coverage(range, withStudentCounts(report.bySection, allSections))}`,
    breakdown: capped(report.bySection.map((s) => `${s.name}: ${s.marked ? `${s.absent} absent of ${s.marked} marked` : 'not marked'}`).concat(listed)),
    link,
  };
}

async function sectionComparison(tools, { range, superlative }) {
  const report = await tools.call('compare_section_attendance', range);
  const link = attendanceLink('comparison', range);
  if (!report.sections.length) return { text: `No attendance was marked ${period(range)}, so sections can't be compared.`, breakdown: [], link };
  const high = ['highest', 'best', 'most'].includes(superlative);
  const names = high ? report.highest : report.lowest;
  const value = report.sections.find((s) => s.name === names[0]).percentage;
  let text;
  if (report.sections.length === 1) {
    text = `Only ${names[0]} has attendance ${period(range)} (${percent(value)}), so there is nothing to compare it with.`;
  } else if (report.lowest.length === report.sections.length) {
    text = `All sections were level at ${percent(value)} ${period(range)}.`;
  } else {
    text = `${names.join(' and ')} had the ${high ? 'highest' : 'lowest'} attendance ${period(range)}, at ${percent(value)}.`;
  }
  return {
    text,
    breakdown: report.sections
      .map((s) => `${s.name}: ${s.percentage}% (${s.present}/${s.marked}, ${plural(s.daysMarked, 'day')})`)
      .concat(report.noData.map((name) => `${name}: not marked`)),
    link,
  };
}

export const handlers = { collected, outstanding, unpaid, monthly, percentage, absences, sectionComparison };
