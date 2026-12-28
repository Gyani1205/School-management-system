import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { requireRole } from '../src/middleware/auth.js';
import { requireSectionAccess } from '../src/middleware/sectionAccess.js';
import { listSections, listStudents } from '../src/services/section.service.js';
import { createApiClient } from '../src/mcp/apiClient.js';
import { connectTools } from '../src/mcp/client.js';
import { createMcpServer } from '../src/mcp/server.js';
import { TOOLS } from '../src/mcp/tools.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

let server;
let baseUrl;
const tokens = {};
const sign = (id, options = {}) => jwt.sign({}, env.jwtSecret, { subject: String(id), expiresIn: '1h', ...options });
const RANGE = { startDate: '2026-01-01', endDate: '2026-01-31' };
const argsFor = (tool) => ('startDate' in tool.inputSchema ? RANGE : {});

before(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Payment","StudentFee","Attendance","Student","TeacherSection","Section","User" RESTART IDENTITY CASCADE',
  );
  const user = (email, role) => prisma.user.create({ data: { name: email, email, role, passwordHash: 'unused' } });
  const admin = await user('admin@t.test', 'SUPER_ADMIN');
  const teacher = await user('teacher@t.test', 'TEACHER');
  await prisma.section.create({ data: { name: 'Section A' } });
  tokens.admin = `Bearer ${sign(admin.id)}`;
  tokens.teacher = `Bearer ${sign(teacher.id)}`;
  tokens.expired = `Bearer ${sign(admin.id, { expiresIn: -10 })}`;
  tokens.forged = 'Bearer not.a.token';
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await prisma.$disconnect();
});

const withTools = async (authorization, run) => {
  const tools = await connectTools(createApiClient(baseUrl, authorization));
  try {
    return await run(tools);
  } finally {
    await tools.close();
  }
};

test('MCP lists the eight read-only tools, none of which accepts identity', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([createMcpServer({}).connect(b), client.connect(a)]);
  const { tools } = await client.listTools();
  await client.close();
  assert.deepEqual(tools.map((t) => t.name).sort(), TOOLS.map((t) => t.name).sort());
  assert.equal(tools.length, 8);
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    for (const key of Object.keys(tool.inputSchema.properties ?? {})) {
      assert.doesNotMatch(key, /token|auth|user|parent|role/i, `${tool.name}.${key}`);
    }
  }
});

test('every tool calls its own REST endpoint', async () => {
  await withTools(tokens.admin, async (tools) => {
    for (const tool of TOOLS) await tools.call(tool.name, argsFor(tool));
    assert.deepEqual(tools.apiCalls.map((c) => c.split(/[ ?]/)[1]), TOOLS.map((t) => `/api${t.path}`));
  });
});

test('tools are refused for missing, expired and forged tokens, and for the wrong role', async () => {
  for (const [who, status] of [['forged', 401], ['expired', 401], ['missing', 401], ['teacher', 403]]) {
    await withTools(tokens[who] ?? '', async (tools) => {
      await assert.rejects(tools.call('get_outstanding_fees'), new RegExp(`returned ${status}`), who);
    });
  }
});

test('a chat answer reports which tools it used', async () => {
  const res = await request(server).post('/api/chat').set('Authorization', tokens.admin)
    .send({ message: 'How much fee is still due?' }).expect(200);
  assert.deepEqual(res.body.toolCalls, ['list_sections', 'get_outstanding_fees']);
  assert.equal(res.body.apiCalls.length, 2);
});

test('a role that is not explicitly allowed is denied', async () => {
  const parent = { id: 999, role: 'PARENT' };
  const next = () => assert.fail('request was let through');
  await assert.rejects(requireSectionAccess({ user: parent, valid: { sectionId: 1 } }, {}, next), { status: 403 });
  assert.throws(() => requireRole('SUPER_ADMIN', 'TEACHER')({ user: parent }, {}, next), { status: 403 });
  await assert.rejects(listSections(parent), { status: 403 });
  await assert.rejects(listStudents(parent, {}), { status: 403 });
});

test('agent and tool folders cannot reach the database, and the agent makes no HTTP calls', () => {
  for (const folder of ['chat', 'mcp']) {
    const dir = new URL(`../src/${folder}/`, import.meta.url);
    for (const file of readdirSync(dir)) {
      const source = readFileSync(new URL(file, dir), 'utf8');
      const imports = [...source.matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const path of imports) assert.doesNotMatch(path, /prisma|db\.js|services|controllers/, `${folder}/${file}`);
      if (folder === 'chat') {
        assert.doesNotMatch(source, /\bfetch\(/, `${file} calls fetch`);
        for (const path of imports) assert.doesNotMatch(path, /mcp|apiClient/, `${file} imports ${path}`);
      }
    }
  }
});
