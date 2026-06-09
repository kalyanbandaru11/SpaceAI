/**
 * One-time Supabase setup helper.
 *
 * Option A — Management API (creates tables automatically):
 *   1. Create a token: https://supabase.com/dashboard/account/tokens
 *   2. Run:
 *      SUPABASE_ACCESS_TOKEN=your_pat \
 *      SUPABASE_URL=https://YOUR_REF.supabase.co \
 *      node scripts/setup-supabase.mjs
 *
 * Option B — Manual:
 *   Copy supabase/schema.sql into Supabase Dashboard → SQL Editor → Run
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(join(__dirname, '../supabase/schema.sql'), 'utf8');

const url = process.env.SUPABASE_URL?.trim();
const accessToken = process.env.SUPABASE_ACCESS_TOKEN?.trim();

if (!url) {
  console.error('Missing SUPABASE_URL (e.g. https://abcdefgh.supabase.co)');
  process.exit(1);
}

const projectRef = url.replace('https://', '').replace('.supabase.co', '').split('.')[0];

if (!accessToken) {
  console.log('No SUPABASE_ACCESS_TOKEN set.\n');
  console.log('Paste this SQL in Supabase Dashboard → SQL Editor → Run:\n');
  console.log('---');
  console.log(sql);
  console.log('---\n');
  console.log(`Project URL to use in SpaceAi Settings: ${url}`);
  console.log('Also copy your sb_publishable_ or anon key (NOT sb_secret_) into Settings.');
  process.exit(0);
}

console.log(`Running schema on project: ${projectRef}`);

const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query: sql }),
});

const body = await response.text();

if (!response.ok) {
  console.error('Setup failed:', response.status, body);
  process.exit(1);
}

console.log('Tables created successfully.');
console.log(`Add to SpaceAi Settings → Supabase URL: ${url}`);
console.log('Add your sb_publishable_ or anon public key (not sb_secret_).');
