// Prepara para la web lo que deja tools/blender/pintar_armas.py: copia los GLB y pasa las texturas a webp.
// También los iconos del menú, si se corrió tools/blender/iconos_armas.py.
//   node tools/armas-web.js <carpeta de salida de Blender>
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGEN = process.argv[2], RAIZ = fileURLToPath(new URL('../', import.meta.url));
const ARMAS = { AK47: 'ak47', Pistola: 'pistola', Francotirador: 'sniper', Subfusil: 'subfusil', Escopeta: 'escopeta' };
const kb = (f) => Math.round(statSync(f).size / 1024);
function webp(origen, salida, lado, calidad) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', origen, '-vf', `scale=${lado}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(calidad), salida]);
  if (r.status) throw new Error(String(r.stderr));
  return kb(salida);
}
for (const [arma, id] of Object.entries(ARMAS)) {
  const glb = join(ORIGEN, arma + '.glb');
  if (!existsSync(glb)) continue;
  copyFileSync(glb, join(RAIZ, 'docs/modelos', arma + '.glb'));
  const web = (t) => join(RAIZ, 'client/public/modelos', `${id}_${t}.webp`), de = (t) => join(ORIGEN, `${arma}_${t}.png`);
  console.log(id, 'GLB', kb(glb), '| color', webp(de('diff'), web('diff'), 2048, 82), '| relieve', webp(de('nor'), web('nor'), 1024, 86), '| rugosidad y metal', webp(de('orm'), web('orm'), 1024, 80),
    '| celular', webp(de('diff'), join(RAIZ, 'client/public/ahorro', `${id}_diff.webp`), 1024, 74), 'KB');
  const icono = join(ORIGEN, `icono_${arma}.png`);
  if (existsSync(icono)) {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', icono, '-vf', 'scale=600:280:flags=area', '-pix_fmt', 'bgra', '-c:v', 'libwebp', '-quality', '90', join(RAIZ, 'client/public/armas', id + '.webp')]);
    if (r.status) throw new Error(String(r.stderr));
  }
}
