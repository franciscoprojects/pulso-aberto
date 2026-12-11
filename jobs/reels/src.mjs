// Seleção e geração automática de Reels a partir de carrosséis já publicados (mesmo conteúdo verificado, em vídeo vertical).
// Nunca publica: só cria o pacote (assets/reels/<slug>/reel.mp4 + legenda.txt); a publicação exige OK no Telegram (instagram-reel-publicar).
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const REGRAS = { max_por_semana: 3, min_dias_entre: 2, idade_min_dias: 1, idade_max_dias: 21, seg_por_slide: 3.5, seg_capa: 3, fade: 0.5 };
const DIA = 86400000;
const dataDe = (nome) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(nome); return m ? Date.parse(m[1] + 'T12:00:00Z') : null; };

/** Escolhe o carrossel a converter. posts/reels: nomes das pastas existentes. Devolve {post} ou {motivo}. Pura e determinística. */
export function escolher({ posts, reels, agora, regras = REGRAS }) {
  const feitos = new Set(reels.map((r) => r.replace(/^\d{4}-\d{2}-\d{2}-/, '')));
  const datasReels = reels.map(dataDe).filter(Boolean).sort((a, b) => b - a);
  if (datasReels[0] != null && agora - datasReels[0] < regras.min_dias_entre * DIA - 12 * 3600000) return { motivo: `último Reel há menos de ${regras.min_dias_entre} dias` };
  const semana = datasReels.filter((d) => agora - d < 7 * DIA).length;
  if (semana >= regras.max_por_semana) return { motivo: `já há ${semana} Reels nos últimos 7 dias` };
  const cand = posts
    .map((p) => ({ p, d: dataDe(p) }))
    .filter((x) => x.d != null && !feitos.has(x.p) && agora - x.d >= regras.idade_min_dias * DIA - 12 * 3600000 && agora - x.d <= regras.idade_max_dias * DIA)
    .sort((a, b) => b.d - a.d);
  if (!cand.length) return { motivo: 'sem carrossel recente por converter' };
  return { post: cand[0].p };
}

/** Duração total do vídeo (s) para n slides com fade entre eles. */
export function legendaReel(legenda) {
  const l = legenda.trim();
  const extra = 'Versão em vídeo de um carrossel já publicado no nosso feed. Detalhe no site (link na bio).';
  const partes = l.split(/\n\n/);
  const i = partes.findIndex((p) => /^#/.test(p.trim()));
  if (i > 0) partes.splice(i, 0, extra); else partes.push(extra);
  const out = partes.join('\n\n');
  if (out.length > 2200) throw new Error('legenda do Reel acima de 2200 caracteres');
  return out + '\n';
}

/** Cor de fundo do cartão (pixel do canto), para as margens do vídeo coincidirem com o tema claro/escuro. */
export function corFundo(slide) {
  const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', slide, '-vf', 'crop=8:8:4:4,scale=1:1', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  if (b.length < 3) throw new Error(`não foi possível ler a cor de fundo de ${slide}`);
  return '0x' + [...b.subarray(0, 3)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function gerarVideo(slides, saida, r = REGRAS) {
  const n = slides.length;
  if (n < 2 || n > 10) throw new Error(`número de slides inválido: ${n}`);
  const args = ['-y', '-loglevel', 'error'];
  const durs = slides.map((_, i) => (i === 0 ? r.seg_capa : r.seg_por_slide) + (i < n - 1 ? r.fade : 0));
  slides.forEach((s, i) => args.push('-loop', '1', '-t', String(durs[i]), '-framerate', '30', '-i', s));
  args.push('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo');
  const f = slides.map((_, i) => `[${i}:v]scale=1080:1350:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=${corFundo(slides[i])},setsar=1,fps=30,format=yuv420p[v${i}]`);
  let ult = 'v0', off = 0;
  for (let i = 1; i < n; i++) {
    off += durs[i - 1] - r.fade;
    f.push(`[${ult}][v${i}]xfade=transition=fade:duration=${r.fade}:offset=${off.toFixed(2)}[x${i}]`);
    ult = `x${i}`;
  }
  const total = off + durs[n - 1];
  args.push('-filter_complex', f.join(';'), '-map', `[${ult}]`, '-map', `${n}:a`, '-t', total.toFixed(2), '-c:v', 'libx264', '-profile:v', 'high', '-crf', '23', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '64k', '-shortest', saida);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  return total;
}

export function criarPacote(postDir, saidaDir) {
  const slides = readdirSync(postDir).filter((f) => /^\d{2}-.*\.jpg$/.test(f)).sort().map((f) => path.join(postDir, f));
  const leg = path.join(postDir, 'legenda.txt');
  if (!existsSync(leg)) throw new Error(`falta ${leg}`);
  // Gera numa pasta temporária e só depois move: uma falha a meio não deixa um pacote incompleto (que bloquearia o ritmo).
  const tmp = `${saidaDir}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  try {
    var seg = gerarVideo(slides, path.join(tmp, 'reel.mp4'));
    writeFileSync(path.join(tmp, 'legenda.txt'), legendaReel(readFileSync(leg, 'utf8')));
    // Derivado de um carrossel já publicado (logo já aprovado): dispensa o OK prévio, mantém prévia e Cancelar (decisão do responsável, 2026-12-11).
    writeFileSync(path.join(tmp, 'origem.json'), JSON.stringify({ post_aprovado: true, post: path.basename(postDir) }) + '\n');
    renameSync(tmp, saidaDir);
  } catch (e) { rmSync(tmp, { recursive: true, force: true }); throw e; }
  return { slides: slides.length, segundos: seg };
}
