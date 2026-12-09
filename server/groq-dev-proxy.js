import { Readable } from 'node:stream';
import { loadEnv } from 'vite';

const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const LOOPBACK_ADDRESS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const MAX_BODY_BYTES = 12_000;

function reject(response, status) {
  response.writeHead(status, { 'Cache-Control': 'no-store' }).end();
}

export function groqDevProxy() {
  return {
    name: 'groq-dev-proxy',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir, ['GROQ_', 'VITE_GROQ_']);
      const apiKey = env.GROQ_API_KEY || env.VITE_GROQ_API_KEY;

      server.middlewares.use('/api/groq', async (request, response) => {
        const { host, origin } = request.headers;
        if (!LOOPBACK_ADDRESS.has(request.socket.remoteAddress) || !LOOPBACK_HOST.test(host) ||
            origin !== `http://${host}`) return reject(response, 403);
        if (request.method !== 'POST') return reject(response, 405);
        if (!apiKey) return reject(response, 503);
        if (!request.headers['content-type']?.startsWith('application/json')) return reject(response, 415);

        let parsed;
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of request.iterator({ destroyOnReturn: false })) {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
              request.resume();
              return reject(response, 413);
            }
            chunks.push(chunk);
          }
          parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          return reject(response, 400);
        }

        const { systemPrompt, userMessage } = parsed ?? {};
        if (typeof systemPrompt !== 'string' || typeof userMessage !== 'string' ||
            !systemPrompt.trim() || !userMessage.trim()) return reject(response, 400);

        const controller = new AbortController();
        response.once('close', () => controller.abort());
        try {
          const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'llama-3.3-70b-versatile',
              messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }],
              temperature: 0.7,
              max_tokens: 150,
              stream: true,
            }),
          });
          if (!upstream.ok || !upstream.body) {
            await upstream.body?.cancel();
            return reject(response, 502);
          }
          response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
          Readable.fromWeb(upstream.body).on('error', () => response.destroy()).pipe(response);
        } catch {
          if (!response.destroyed) reject(response, 502);
        }
      });
    },
  };
}
