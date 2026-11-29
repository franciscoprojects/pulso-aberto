import { Hono } from 'hono';

/** Constrói a app; separada do entrypoint para ser testável sem Workers runtime. */
export function createApp() {
  const app = new Hono();
  app.get('/health', async (c) => {
    const out = { ok: true, ref: null, votos: null };
    try {
      if (c.env?.REF) { await c.env.REF.prepare('SELECT 1').first(); out.ref = 'ok'; }
      if (c.env?.VOTOS) { await c.env.VOTOS.prepare('SELECT 1').first(); out.votos = 'ok'; }
    } catch (err) {
      console.error('health: falha de base de dados', err?.message);
      return c.json({ ok: false, erro: 'db' }, 503);
    }
    return c.json(out);
  });
  app.notFound((c) => c.json({ erro: 'nao_encontrado' }, 404));
  return app;
}
