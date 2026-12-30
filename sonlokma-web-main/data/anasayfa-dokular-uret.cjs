// Yalnızca file:// önizlemesi için üç kutunun ve maskotun yerel doku kopyalarını üretir.
const fs = require('node:fs');
const path = require('node:path');
const products = require('./urunler.json');
const images = ['P003', 'P010', 'P007'].map(id => products.find(p => p.id === id).gorsel);
images.push('assets/image/logo/SonLokma_Yazisiz.png');
const textures = {};
for (const file of images) {
  const ext = path.extname(file).slice(1);
  const bytes = fs.readFileSync(path.resolve(__dirname, '..', file));
  textures[file] = 'data:image/' + ext + ';base64,' + bytes.toString('base64');
}
const content = '// anasayfa-dokular-uret.cjs ile üretildi. Elle düzenlemeyin.\n'
  + 'globalThis.sonLokmaDokular = ' + JSON.stringify(textures) + ';\n';
fs.writeFileSync(path.join(__dirname, 'anasayfa-dokular.js'), content);

