// Runs the tests against TEST_DATABASE_URL only, never the development database.
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.includes('test')) {
  console.error('Set TEST_DATABASE_URL to a database whose name contains "test". It is wiped on every run.');
  process.exit(1);
}
const env = { ...process.env, DATABASE_URL: url, NODE_ENV: 'test', APP_TIMEZONE: 'Asia/Kolkata' };
if (!env.SKIP_MIGRATE) execSync('npx prisma migrate deploy', { stdio: 'inherit', env });
const files = readdirSync('tests').filter((f) => f.endsWith('.test.js')).map((f) => `tests/${f}`);
execSync(`node --test --test-concurrency=1 ${files.join(' ')}`, { stdio: 'inherit', env });
