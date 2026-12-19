const fs = require('fs');
const esbuild = require('esbuild');

const read = file => fs.readFileSync(file, 'utf8');
const script = esbuild.buildSync({
  entryPoints: ['src/main.js'],
  format: 'iife',
  target: 'es2020',
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'none'
}).outputFiles[0].text;

const html = read('src/page.html')
  .replace('<!-- lettering -->', () => read('src/lettering.svg'))
  .replace('<!-- library license -->', () => '<!-- Three.js\n' + read('node_modules/three/LICENSE') + '-->')
  .replace('/* scene */', () => script.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync('index.html', html);
console.log('Built standalone index.html');
