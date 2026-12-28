// The REST endpoints offered to the agent, one read-only tool each.
// No tool accepts a token or user id: identity comes only from the authenticated request.
import { z } from 'zod';

const sectionId = z.number().int().positive().optional().describe('Limit to one section');
const date = z.string().describe('YYYY-MM-DD');
const range = { startDate: date, endDate: date };

const tool = (name, path, description, inputSchema = {}) => ({ name, path, description, inputSchema });

export const TOOLS = [
  tool('list_sections', '/sections', 'Class sections and their student counts'),
  tool('get_fees_collected', '/reports/fees/collected', 'Fees collected between two dates', { ...range, sectionId }),
  tool('get_outstanding_fees', '/reports/fees/outstanding', 'Fees still due as of now', { sectionId }),
  tool('get_unpaid_students', '/reports/fees/unpaid-students', 'Students who have paid nothing', { sectionId }),
  tool('get_monthly_fee_comparison', '/reports/fees/monthly-comparison', 'This month to date against last month', {
    asOf: date.optional(),
    sectionId,
  }),
  tool('get_attendance_percentage', '/reports/attendance/percentage', 'Attendance percentage between two dates', { ...range, sectionId }),
  tool('get_absences', '/reports/attendance/absences', 'Absent students between two dates', { ...range, sectionId }),
  tool('compare_section_attendance', '/reports/attendance/section-comparison', 'Sections ranked by attendance', range),
];
