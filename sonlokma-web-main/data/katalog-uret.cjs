const fs = require('node:fs');
const path = require('node:path');

const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const catalog = [read('urunler.json'), read('isletmeler.json')];
const target = path.join(__dirname, 'katalog-yerel.js');
const output = '// katalog-uret.cjs ile JSON kaynaklarından üretildi. Elle düzenlemeyin.\n'
  + 'globalThis.sonLokmaYerelKatalog = ' + JSON.stringify(catalog, null, 2) + ';\n';

if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
    console.error('Yerel katalog güncel değil. node data/katalog-uret.cjs komutunu çalıştırın.');
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(target, output, 'utf8');
}
