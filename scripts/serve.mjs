import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files } from './site.mjs';

const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json'
};

export function server(root = '.', prefix = '/') {
  return createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const file = path.slice(prefix.length) || 'index.html';
    if (!path.startsWith(prefix) || !files.includes(file)) return res.writeHead(404).end();
    try {
      const body = await readFile(root + '/' + file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'text/plain; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  server().listen(8080, '127.0.0.1', () => console.log('http://127.0.0.1:8080/'));
}
