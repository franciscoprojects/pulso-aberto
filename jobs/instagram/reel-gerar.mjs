// Uso: node reel-gerar.mjs <pacote de post (assets/posts/X)> [pasta de saída, por omissão assets/reels]
// Gera um Reel vertical 1080x1920 (H.264, sem áudio) a partir dos cartões JPG de um post já publicado: cada cartão fica 3,5 s com fusão de 0,5 s.
// Escreve reel.mp4 + legenda.txt em <saída>/<nome do pacote>. A legenda difere da do post (prefixo) para a deteção de duplicados por legenda não confundir os dois.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const SLIDE_S = 3.5;
export const FADE_S = 0.5;
export const MAX_SLIDES = 6;
const PREFIXO = 'Em vídeo: ';

export function legendaReel(legendaPost) {
  const l = legendaPost.trim();
  const cortada = l.replace(/Votação no hemiciclo e por partido no cartão \d+[^\n]*\n?/g, '').replace(/Estado e fase atual no cartão \d+\.?\n?/g, '');
  return `${PREFIXO}${cortada.replace(/\n{3,}/g, '\n\n').trim()}`.slice(0, 2200);
}

export function filtroXfade(n) {
  // n imagens já com o mesmo tamanho; devolve o filter_complex com fusões encadeadas.
  if (n < 1) throw new Error('sem cartões');
  const partes = [];
  for (let i = 0; i < n; i++) partes.push(`[${i}:v]scale=1080:-2,setsar=1,format=yuv420p[s${i}]`);
  if (n === 1) return { filtro: partes.join(';'), saida: 's0' };
  let anterior = 's0';
  for (let i = 1; i < n; i++) {
    const off = (SLIDE_S - FADE_S) * i;
    partes.push(`[${anterior}][s${i}]xfade=transition=fade:duration=${FADE_S}:offset=${off}[x${i}]`);
    anterior = `x${i}`;
  }
  return { filtro: partes.join(';'), saida: anterior };
}

function corDeFundo(img) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', img, '-vf', 'crop=2:2:2:2', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer' });
  if (r.status !== 0 || r.stdout.length < 3) throw new Error(`não foi possível ler a cor de fundo de ${img}: ${r.stderr}`);
  return [...r.stdout.subarray(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function gerar(pacote, saidaRaiz = 'assets/reels') {
  const cartoes = readdirSync(pacote).filter((f) => /^\d+.*\.jpg$/i.test(f)).sort().slice(0, MAX_SLIDES).map((f) => path.join(pacote, f));
  if (cartoes.length < 2) throw new Error(`${pacote}: menos de 2 cartões`);
  const legendaFonte = path.join(pacote, 'legenda.txt');
  if (!existsSync(legendaFonte)) throw new Error(`${pacote}: falta legenda.txt`);
  const nome = path.basename(pacote);
  const dest = path.join(saidaRaiz, nome);
  if (existsSync(path.join(dest, 'reel.mp4'))) return { dest, existente: true };
  mkdirSync(dest, { recursive: true });
  const cor = corDeFundo(cartoes[0]);
  const { filtro, saida } = filtroXfade(cartoes.length);
  const total = SLIDE_S * cartoes.length - FADE_S * (cartoes.length - 1);
  const args = ['-v', 'error', '-y'];
  for (const c of cartoes) args.push('-loop', '1', '-framerate', '30', '-t', String(SLIDE_S), '-i', c);
  args.push('-filter_complex', `${filtro};[${saida}]pad=1080:1920:0:(1920-ih)/2:color=0x${cor}[v]`, '-map', '[v]', '-t', String(total), '-r', '30', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '23', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(dest, 'reel.mp4'));
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${r.stderr}`);
  writeFileSync(path.join(dest, 'legenda.txt'), legendaReel(readFileSync(legendaFonte, 'utf8')) + '\n');
  return { dest, existente: false, segundos: total };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const [pacote, saida] = process.argv.slice(2);
  if (!pacote) { console.error('uso: reel-gerar.mjs <pacote> [saida]'); process.exit(2); }
  console.log(JSON.stringify(gerar(pacote, saida)));
}
