import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const target = new URL('../.env', import.meta.url);
if (existsSync(target)) {
  console.log('server/.env already exists, leaving it unchanged.');
} else {
  const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  writeFileSync(target, example.replace(/JWT_SECRET=".*"/, `JWT_SECRET="${randomBytes(32).toString('hex')}"`));
  console.log('Created server/.env. Check DATABASE_URL before migrating.');
}
