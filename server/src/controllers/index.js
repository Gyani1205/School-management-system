import * as auth from '../services/auth.service.js';
import * as sections from '../services/section.service.js';
import * as attendance from '../services/attendance.service.js';
import * as fees from '../services/fee.service.js';
import * as reports from '../services/report.service.js';
import { runAgent } from '../chat/agent.js';
import { createApiClient } from '../mcp/apiClient.js';
import { connectTools } from '../mcp/client.js';

const send = (fn, status = 200) => async (req, res) => res.status(status).json(await fn(req));

export const authController = {
  login: send((req) => auth.login(req.valid)),
  me: send((req) => ({ user: req.user })),
};

export const directoryController = {
  sections: send((req) => sections.listSections(req.user)),
  students: send((req) => sections.listStudents(req.user, req.valid)),
};

export const attendanceController = {
  sheet: send((req) => attendance.getSheet(req.valid)),
  save: send((req) => attendance.saveSheet(req.user, req.valid)),
  history: send((req) => attendance.getHistory(req.valid)),
};

export const feeController = {
  summary: send(async () => fees.totals(await fees.getAccounts())),
  students: send(async (req) => (await fees.getAccounts(req.valid)).map(fees.toAccountDto)),
  detail: send((req) => fees.getStudentDetail(req.valid.id)),
  setFee: send((req) => fees.setTotalFee(req.valid.id, req.valid.totalFee)),
  payments: send((req) => fees.listPayments(req.valid)),
  recordPayment: send((req) => fees.recordPayment(req.user, req.valid), 201),
};

export const reportController = {
  collected: send((req) => reports.feesCollected(req.valid)),
  outstanding: send((req) => reports.feesOutstanding(req.valid)),
  unpaid: send((req) => reports.unpaidStudents(req.valid)),
  monthly: send((req) => reports.monthlyComparison(req.valid)),
  percentage: send((req) => reports.attendancePercentage(req.valid)),
  absences: send((req) => reports.attendanceAbsences(req.valid)),
  comparison: send((req) => reports.sectionComparison(req.valid)),
};

export const chatController = {
  // The agent receives only MCP tools, which call the REST API with the caller's own token.
  ask: send(async (req) => {
    const api = createApiClient(`http://127.0.0.1:${req.socket.localPort}`, req.headers.authorization);
    const tools = await connectTools(api);
    try {
      return await runAgent({ message: req.valid.message, pending: req.valid.pending, tools });
    } finally {
      await tools.close();
    }
  }),
};
