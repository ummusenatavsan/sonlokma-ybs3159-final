import { copyFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'deployment');
const netlify = process.argv.includes('--netlify') || process.env.NETLIFY === 'true';
const projectRef = process.env.SUPABASE_PROJECT_REF ?? 'mccgilmqawkjczqntjui';
const presentation = projectRef === 'noadlfacwtrboclbwtil';
if ((netlify && !presentation) || (!presentation && projectRef !== 'mccgilmqawkjczqntjui')) {
  throw new Error('Supabase proje hedefi doğrulanamadı.');
}
const url = `https://${projectRef}.supabase.co`;
const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const membership = !netlify && (presentation || process.env.SONLOKMA_ENABLE_SIGNIN === 'true');

if (netlify && process.env.SONLOKMA_PRIVATE_ACCESS_READY !== 'true') {
  throw new Error('Dağıtım durduruldu: Netlify ziyaretçi erişimini önce Private olarak yapılandırın.');
}
if ((key && !/^sb_publishable_[\w-]+$/.test(key)) || ((membership || netlify) && !key)) {
  throw new Error('Üyelik için geçerli bir yayımlanabilir anahtar gerekiyor.');
}

const paths = readFileSync(join(root, 'scripts/frontend-manifest.txt'), 'utf8').trim().split(/\r?\n/);
const seen = new Set();
const safePath = /^(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_-]+(?:\.(?:html|css|js|json|png|webp|webm|mp4|ttf|txt))?$/u;
for (const path of paths) {
  const lowerPath = path.toLowerCase();
  if (!(safePath.test(path) || /^assets\/test\/ogrenci\.(pdf|jpg)$/.test(path)) || seen.has(lowerPath) || lowerPath.startsWith('assets/documents/')
      || lowerPath.startsWith('supabase/') || lowerPath === 'js/student-document-development.js'
      || /(?:^|\/)config\.[^/]+$/i.test(path)
      || /(?:^|\/)admin[^/]*$/i.test(path)) {
    throw new Error('Yayın listesinde geçersiz, yinelenen veya özel dosya var.');
  }
  seen.add(lowerPath);
  let source = root;
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    source = join(source, part);
    const info = lstatSync(source);
    if (index === parts.length - 1 ? !info.isFile() : !info.isDirectory()) {
      throw new Error(`Yayın listesinde normal dosya veya dizin bekleniyor: ${path}`);
    }
  }
}

const staging = mkdtempSync(join(root, '.deployment-'));
try {
  for (const path of paths) {
    const target = join(staging, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, path), target);
  }
  const config = {
    projectRef, url, publishableKey: key,
    membershipEnabled: membership,
    publicCatalogOnly: netlify,
    presentation,
    membershipSignupEnabled: membership && (presentation || process.env.SONLOKMA_DIRECT_SIGNUP === 'true'),
    documentPreviewEnabled: false,
    studentPdfEnabled: presentation && membership,
  };
  writeFileSync(join(staging, 'js/config.js'), 'export const supabaseConfig = Object.freeze(' + JSON.stringify(config, null, 2) + ');\n');
  writeFileSync(join(staging, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

  if (output !== resolve(root, 'deployment') || !output.startsWith(resolve(root) + sep)) throw new Error('Yayın dizini geçersiz.');
  const previous = lstatSync(output, { throwIfNoEntry: false });
  if (previous && !previous.isDirectory()) throw new Error('Yayın dizini normal bir dizin olmalıdır.');
  if (previous) rmSync(output, { recursive: true });
  // Windows can reject a directory rename even when individual file copies work.
  if (process.platform === 'win32') cpSync(staging, output, { recursive: true, force: false, errorOnExist: true });
  else renameSync(staging, output);
  console.log(`${paths.length + 2} yayın dosyası hazırlandı.`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
