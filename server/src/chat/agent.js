/**
 * question -> parser (intent, dates, section) -> MCP tool -> REST API -> wording.
 * This folder has no database or HTTP access; automated tests enforce that.
 */
import { env } from '../config/env.js';
import { todayIn } from '../utils/dates.js';
import { hasTopic, parseQuestion } from './parser.js';
import { handlers } from './intents.js';

export const HELP = [
  'Fees collected for a period, e.g. "How much fee was collected in the last 2 weeks?"',
  'Fees still due, overall or per section',
  'Students who have not paid anything',
  'Fees collected this month vs last month',
  'Attendance percentage for a period or section',
  'Number of absent students, and which section had the lowest attendance',
];

const reply = (type, text, extra = {}) => ({ type, text, breakdown: [], total: null, link: null, apiCalls: [], pending: null, toolCalls: [], ...extra });

export async function runAgent({ message, pending, tools, today = todayIn(env.timeZone) }) {
  // A bare follow-up such as "last month" completes the question we just asked about.
  const question = pending && !hasTopic(message) ? `${pending} ${message}` : message;
  const parsed = parseQuestion(question, today);

  if (parsed.type === 'unsupported') {
    return reply('unsupported', 'I can only answer questions about attendance and fees. Here is what I can do:', { breakdown: HELP });
  }
  if (parsed.type === 'clarification') {
    return reply('clarification', parsed.reason, { pending: parsed.needsPeriod ? question : null });
  }

  const sections = await tools.call('list_sections');
  const named = parsed.sections.map((token) => ({
    token,
    section: sections.find((s) => s.name.toLowerCase().split(/\s+/).at(-1) === token),
  }));
  const unknown = named.filter((n) => !n.section);
  if (unknown.length) {
    return reply('clarification', `I couldn't find section ${unknown.map((n) => n.token.toUpperCase()).join(', ')}. The sections are ${sections.map((s) => s.name).join(', ')}.`);
  }
  // Naming every section (or none) means "all sections"; a partial list of several is not supported.
  if (named.length > 1 && named.length !== sections.length) {
    return reply('clarification', 'Please name one section, or none to include them all.');
  }
  const section = named.length === 1 ? named[0].section : undefined;

  const answer = await handlers[parsed.intent](tools, parsed, section, sections);
  return reply('answer', answer.text, { ...answer, apiCalls: tools.apiCalls, toolCalls: tools.toolCalls });
}
