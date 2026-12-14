// Visor autónomo para revisar el plantel sin publicar la aplicación ni arrancar un servidor.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const salida = process.argv[2];
if (!salida?.endsWith('.html')) throw Error('Uso: node tools/exportar-plantel.js ruta/plantel.html');
const archivos = {};
for (const nombre of ['dommo-base.glb','rostros.png','chaleco.png']) {
  const bytes = await readFile(resolve('client/public/modelos',nombre));
  const formato = nombre.endsWith('.glb') ? 'model/gltf-binary' : 'image/png';
  archivos[nombre] = 'data:'+formato+';base64,'+bytes.toString('base64');
}
const compilacion = await build({
  entryPoints:['client/src/plantel.js'], bundle:true, format:'esm', target:'es2022',
  write:false, minify:true, loader:{'.glb':'dataurl'}, define:{'import.meta.env.BASE_URL':'"./"','import.meta.env.DEV':'false'},
  plugins:[{
    name:'plantel-local',
    setup(b) {
      b.onLoad({filter:/render[\\/]modelos\.js$/},async ({path})=>{
        const codigo = await readFile(path,'utf8');
        const patron = /const ruta = [^;]+;/;
        if (!patron.test(codigo)) throw Error('No se encontró el cargador de recursos del visor.');
        return { contents:codigo.replace(patron,'const ruta = nombre => window.recursos[nombre];'),loader:'js' };
      });
    },
  }],
});
const pagina = await readFile('client/plantel.html','utf8');
const script = compilacion.outputFiles[0].text.replaceAll('</script','<\\/script');
await writeFile(salida,pagina.replace('<a href="./fichas.html">Fichas 3D</a>','<small>VISTA 3D</small>')
  .replace('<script type="module" src="./src/plantel.js"></script>', () =>
    '<script type="module">window.recursos='+JSON.stringify(archivos)+';\n'+script+'</script>'));

