import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const publishOnly = process.argv.includes('--publish');
const rules = [
  ['private-key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/g],
  ['supabase-secret', /\bsb_secret_[A-Za-z0-9_-]{16,}\b/g],
  ['supabase-access-token', /\bsbp_[A-Za-z0-9]{32,}\b/g],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{35,})\b/g],
  ['provider-token', /\b(?:re_[A-Za-z0-9_-]{24,}|AIza[A-Za-z0-9_-]{35}|whsec_[A-Za-z0-9+/=]{20,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b/g],
  ['jwt', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{16,}\b/g],
  ['bearer', /\bBearer [A-Za-z0-9_~+./=-]{24,}\b/gi],
  ['credential-url', /\b(?:postgres(?:ql)?|https?|smtp):\/\/[^\s/'":<>]+:[^\s/@'"<>]+@[^\s/'"<>]+/gi],
  ['literal-secret', /\b(?:SUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY|ACCESS_TOKEN)|RESEND_(?:API_KEY|WEBHOOK_SECRET)|EMAIL_WORKER_SECRET|ADMIN_PASSWORD|DB_PASSWORD|SMTP_PASSWORD|refresh_token|access_token)["']?\s*[:=]\s*(?:"[^"\r\n]{6,}"|'[^'\r\n]{6,}'|[A-Za-z0-9_+!@%$.-]{8,}(?=\s|$))/gi],
];
const ignoredValues = /^(?:example(?:[_-].*)?|placeholder(?:[_-].*)?|changeme|replace[_-].*|your[_-].*|test[_-].*|synthetic[_-].*|undefined|null|process\.env\..*|import\.meta\.env\..*)$/i;
let scanned = 0;
let binary = 0;
let findings = 0;

function scan(contents, label) {
  if (contents.includes(0) || contents.subarray(0, 512).includes(Buffer.from('%PDF-'))) {
    binary++;
    return;
  }
  scanned++;
  const source = contents.toString('utf8');
  for (const [rule, pattern] of rules) {
    let count = 0;
    for (const hit of source.matchAll(pattern)) {
      if (rule === 'literal-secret') {
        const value = hit[0].replace(/^.*?[:=]\s*/, '').replace(/^['"]|['"]$/g, '');
        if (ignoredValues.test(value)) continue;
      }
      count++;
    }
    if (count) {
      findings += count;
      console.log(`${rule}: ${label} (${count})`);
    }
  }
}

function scanTree(base, label = '') {
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const path = join(base, entry.name);
    const relative = label + entry.name;
    if (entry.isDirectory()) scanTree(path, relative + '/');
    if (entry.isFile()) scan(readFileSync(path), relative);
  }
}

async function scanGit() {
  const ids = execFileSync('git', ['cat-file', '--batch-all-objects', '--batch-check=%(objectname) %(objecttype)'], {
    cwd: root, encoding: 'utf8',
  }).trim().split(/\r?\n/).filter((line) => / (?:blob|commit|tag)$/.test(line)).map((line) => line.split(' ')[0]);
  const git = spawn('git', ['cat-file', '--batch'], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
  const done = new Promise((done, reject) => {
    git.once('error', reject);
    git.once('close', (code) => code === 0 ? done() : reject(new Error('Git nesnesi okunamadı.')));
  });
  git.stdin.end(ids.join('\n') + '\n');
  let pending = Buffer.alloc(0);
  let entry;
  let index = 0;
  for await (const chunk of git.stdout) {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length && index < ids.length) {
      if (!entry) {
        const lineEnd = pending.indexOf(10);
        if (lineEnd < 0) break;
        const [id, , length] = pending.subarray(0, lineEnd).toString('ascii').split(' ');
        if (id !== ids[index] || !/^\d+$/.test(length ?? '')) throw new Error('Git nesne başlığı geçersiz.');
        entry = { id, size: Number(length) };
        pending = pending.subarray(lineEnd + 1);
      }
      if (pending.length <= entry.size) break;
      scan(pending.subarray(0, entry.size), `git:${entry.id}`);
      pending = pending.subarray(entry.size + 1);
      index++;
      entry = undefined;
    }
  }
  await done;
  if (index !== ids.length) throw new Error('Git taraması tamamlanamadı.');
  console.log(`${ids.length} Git blob/commit/tag nesnesi incelendi.`);
}

if (publishOnly) {
  scanTree(join(root, 'deployment'), 'deployment/');
} else {
  scanTree(root);
  scan(readFileSync(join(root, '.git', 'config')), '.git/config');
  await scanGit();
}
console.log(`${scanned} metin, ${binary} ikili/ayrıştırılmayan dosya veya nesne, ${findings} olası eşleşme.`);
if (findings) process.exitCode = 1;
