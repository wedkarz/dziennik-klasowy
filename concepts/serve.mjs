import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
}
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const file =
    path === '/'
      ? 'index.html'
      : path === '/public/class.jpg'
        ? '../public/class.jpg'
        : path.slice(1)
  const type = types[extname(file)]
  if (
    !type ||
    (file !== '../public/class.jpg' &&
      !/^(?:(?:assets|shots)\/)?[\w-]+\.[a-z0-9]+$/.test(file))
  ) {
    res.writeHead(404).end()
    return
  }
  try {
    const data = await readFile(new URL(file, import.meta.url))
    res.writeHead(200, { 'Content-Type': type })
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(3190, '127.0.0.1', () => console.log('http://127.0.0.1:3190/'))
