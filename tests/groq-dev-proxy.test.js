import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Readable, Writable } from 'node:stream';
import test from 'node:test';
import { groqDevProxy } from '../server/groq-dev-proxy.js';

test('the local Groq proxy validates requests and keeps the authorization server-side', async (t) => {
  const previousKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'fake-test-key';
  t.after(() => {
    if (previousKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previousKey;
  });

  let handle;
  groqDevProxy().configureServer({
    config: { mode: 'test', envDir: process.cwd() },
    middlewares: { use(_path, middleware) { handle = middleware; } },
  });

  const send = async (body, options = {}) => {
    const request = Readable.from([Buffer.from(body)]);
    request.socket = { remoteAddress: options.remoteAddress ?? '127.0.0.1' };
    request.headers = {
      host: '127.0.0.1:5173',
      origin: options.origin ?? 'http://127.0.0.1:5173',
      'content-type': 'application/json',
    };
    request.method = 'POST';
    const chunks = [];
    const response = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk);
        callback();
      },
    });
    response.writeHead = (status) => {
      response.status = status;
      return response;
    };
    const finished = once(response, 'finish');
    await handle(request, response);
    await finished;
    return { status: response.status, body: Buffer.concat(chunks).toString() };
  };

  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('data: [DONE]\n\n'));
  assert.equal((await send('{}', { origin: 'https://somewhere.example' })).status, 403);
  assert.equal((await send('{}', { remoteAddress: '192.0.2.4' })).status, 403);
  assert.equal((await send('{')).status, 400);
  assert.equal((await send(' '.repeat(12_001))).status, 413);
  assert.equal(upstream.mock.callCount(), 0);

  const result = await send(JSON.stringify({ systemPrompt: 'You are Mon.', userMessage: 'Hello' }));
  assert.deepEqual(result, { status: 200, body: 'data: [DONE]\n\n' });
  assert.equal(upstream.mock.calls[0].arguments[1].headers.Authorization, 'Bearer fake-test-key');
});
