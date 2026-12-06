// Uso: node reel-previa.mjs <pasta do pacote do Reel>. Regista o Reel no Worker (exige OK) e envia o vídeo para o Telegram (uma só vez; REENVIAR=true repete).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, worker, enviarPreviaReel } from './src/cliente.mjs';

const cfg = config(path.dirname(fileURLToPath(import.meta.url)));
const pacote = process.argv[2];
if (!pacote) { console.error('uso: reel-previa.mjs <pacote>'); process.exit(2); }
if (!cfg.ativo) { console.error('aprovacao inativa (config.json): sem Telegram não há aprovação de Reels'); process.exit(1); }
const slug = path.basename(pacote);
const reg = await worker(cfg, 'POST', '/api/registar', { slug, hora_prevista: new Date().toISOString(), exigir_ok: true });
if (reg.existe && process.env.REENVIAR !== 'true') { console.log(`prévia de ${slug} já enviada (estado: ${reg.estado}); não repete`); process.exit(0); }
if (reg.existe) await worker(cfg, 'POST', '/api/reabrir', { slug });
await enviarPreviaReel(pacote, cfg);
console.log(`prévia do Reel enviada: ${slug}`);
