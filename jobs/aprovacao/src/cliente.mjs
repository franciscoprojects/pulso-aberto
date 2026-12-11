// Cliente do Worker e do Telegram, usado pelos workflows. Nunca imprime segredos.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { idCurto, formatarLisboa } from './estado.mjs';

export const config = (dir) => JSON.parse(readFileSync(path.join(dir, 'config.json'), 'utf8'));

/** Chamada ao Worker com 3 tentativas (erros de rede/5xx). 4xx não se repete. */
export async function worker(cfg, metodo, caminho, corpo) {
  const { APROVACAO_API_KEY: k } = process.env;
  if (!cfg.worker_url || !k) throw new Error('falta worker_url em config.json ou o segredo APROVACAO_API_KEY');
  let ultimo;
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(cfg.worker_url.replace(/\/$/, '') + caminho, { method: metodo, headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(20000) });
      if (r.status === 404 && metodo === 'GET') return null;
      if (r.ok) return await r.json();
      ultimo = new Error(`Worker HTTP ${r.status} em ${caminho}`);
      if (r.status < 500) throw ultimo;
    } catch (e) { ultimo = e; if (/HTTP 4/.test(e.message)) throw e; }
    await new Promise((res) => setTimeout(res, 1500 * t));
  }
  throw ultimo;
}

async function telegram(metodo, corpo) {
  const { TELEGRAM_BOT_TOKEN: t } = process.env;
  const r = await fetch(`https://api.telegram.org/bot${t}/${metodo}`, { method: 'POST', body: corpo, headers: corpo instanceof FormData ? undefined : { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(`Telegram ${metodo}: HTTP ${r.status} ${String(j.description ?? '').slice(0, 200)}`);
  return j.result;
}

/** Envia a pré-visualização (álbum com todas as imagens, legenda e botões). */
export async function enviarPrevia(pacote, horaPrev, extra = '', cfg) {
  const chat = (await worker(cfg, 'GET', '/api/chat')).chat; // o chat autorizado vive no Worker (um só segredo a menos no GitHub)
  const slug = path.basename(pacote), id = idCurto(slug);
  const imgs = readdirSync(pacote).filter((f) => f.endsWith('.jpg')).sort();
  const legenda = readFileSync(path.join(pacote, 'legenda.txt'), 'utf8').trim();
  const fd = new FormData();
  fd.append('chat_id', chat);
  fd.append('media', JSON.stringify(imgs.map((f, i) => ({ type: 'photo', media: `attach://f${i}` }))));
  imgs.forEach((f, i) => fd.append(`f${i}`, new Blob([readFileSync(path.join(pacote, f))], { type: 'image/jpeg' }), f));
  await telegram('sendMediaGroup', fd);
  await telegram('sendMessage', JSON.stringify({ chat_id: chat, text: `LEGENDA:\n\n${legenda}`.slice(0, 4000) }));
  await telegram('sendMessage', JSON.stringify({
    chat_id: chat,
    text: `📣 Pré-visualização: ${slug}\n${imgs.length} imagens. Publica ${formatarLisboa(horaPrev)} (hora de Lisboa).${extra}\nSem resposta, publica 1 h depois dessa hora.`,
    reply_markup: { inline_keyboard: [[{ text: '✅ OK', callback_data: `ok:${id}` }, { text: '🚫 Cancelar', callback_data: `cancel:${id}` }], [{ text: '⏰ Adiar', callback_data: `adiar:${id}` }, { text: '💬 Comentar', callback_data: `comentar:${id}` }]] },
  }));
  return id;
}

/** Envia a pré-visualização de um Reel (vídeo, legenda e botões OK/Cancelar/Comentar). Sem resposta NÃO publica. */
export async function enviarPreviaReel(pacote, cfg, { automatico = false, publicaApos } = {}) {
  const chat = (await worker(cfg, 'GET', '/api/chat')).chat;
  const slug = path.basename(pacote), id = idCurto(slug);
  const legenda = readFileSync(path.join(pacote, 'legenda.txt'), 'utf8').trim();
  const fd = new FormData();
  fd.append('chat_id', chat);
  fd.append('video', new Blob([readFileSync(path.join(pacote, 'reel.mp4'))], { type: 'video/mp4' }), 'reel.mp4');
  await telegram('sendVideo', fd);
  await telegram('sendMessage', JSON.stringify({ chat_id: chat, text: `LEGENDA:\n\n${legenda}`.slice(0, 4000) }));
  await telegram('sendMessage', JSON.stringify({
    chat_id: chat,
    text: automatico
      ? `🎬 Reel (versão em vídeo de um post já aprovado): ${slug}\nPublica sozinho por volta das ${formatarLisboa(publicaApos)} (Lisboa) se não cancelares. OK publica já; Cancelar impede.`
      : `🎬 Reel para aprovar: ${slug}\nSó publica depois de carregares em OK. Sem resposta, não publica.`,
    reply_markup: { inline_keyboard: [[{ text: '✅ OK, publicar', callback_data: `ok:${id}` }, { text: '🚫 Cancelar', callback_data: `cancel:${id}` }], [{ text: '💬 Comentar', callback_data: `comentar:${id}` }]] },
  }));
  return id;
}
