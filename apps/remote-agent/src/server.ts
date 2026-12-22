// Plain Node server around the handler.
import { createServer } from 'node:http';
import { handle } from './handler';
import { atlassianKeys } from './invocation';

const LIMIT = 1024 * 1024;

createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > LIMIT) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
    const reply = await handle(new Request(`http://localhost${req.url}`, { method: req.method ?? 'GET', headers, ...(size ? { body: Buffer.concat(chunks) } : {}) }), atlassianKeys);
    res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text());
  } catch (error) {
    console.error('unexpected failure', error instanceof Error ? error.message : 'unknown');
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(Number(process.env.PORT ?? 5191), process.env.HOST ?? '127.0.0.1', () => console.log('AIxLab agent ready'));
