import { bookRequest, social } from './book.mjs'
import { Server } from 'socket.io'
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
const server = createServer(async (req, res) => {
  if (req.url.startsWith('/auth/')) return social.handle(req, res)
  if (req.url === '/book' || req.url.startsWith('/book/'))
    return bookRequest(req, res, () => io.emit('book-change'))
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
})

// Loopback demo only. The twelve sample identities are selectable, not authenticated.
const port = Number(process.env.PREVIEW_PORT || 3190)
const io = new Server(server, {
  maxHttpBufferSize: 16384,
  allowRequest(req, done) {
    const origin = req.headers.origin
    done(
      null,
      ['127.0.0.1', 'localhost'].some(
        (host) => origin === 'http://' + host + ':' + port,
      ),
    )
  },
})
const history = []
const customGroups = []
const online = new Map()
let sequence = 0
const valid = (id) => Number.isInteger(id) && id >= 0 && id < 12
const direct = (id, peer) =>
  'dm-' + Math.min(id, peer) + '-' + Math.max(id, peer)
function channel(user, key) {
  if (typeof key !== 'string') return
  if (/^u\d{1,2}$/.test(key)) {
    const other = Number(key.slice(1))
    if (valid(other) && other !== user) return direct(user, other)
  } else if (
    /^(s|c[0-2]|z[0-9]{4}-[A-Z0-9]{1,5}-[0-9]+|g[0-3]|x[0-9a-f-]{36})$/.test(
      key,
    )
  )
    return key
}
io.on('connection', (socket) => {
  const user = socket.handshake.auth.user
  if (!valid(user)) return socket.disconnect()
  online.set(socket.id, user)
  const presence = () => io.emit('online', [...new Set(online.values())])
  socket.on('disconnect', () => {
    online.delete(socket.id)
    presence()
  })
  presence()
  socket.emit('catalog', customGroups)
  socket.on('createClub', (data, ack) => {
    if (typeof ack !== 'function') return
    if (
      typeof data?.name !== 'string' ||
      !data.name.trim() ||
      data.name.length > 70 ||
      !Number.isInteger(data.year) ||
      data.year < 1800 ||
      data.year > 2200 ||
      !Array.isArray(data.ids) ||
      !data.ids.every(valid) ||
      customGroups.length >= 100
    )
      return ack(false)
    const club = {
      name: data.name.trim(),
      ids: [...new Set(data.ids.length ? data.ids : [user])],
      year: data.year,
      id: 'x' + crypto.randomUUID(),
    }
    customGroups.push(club)
    io.emit('catalog', [club])
    ack(true)
  })
  const allowed = new Set()
  socket.on('watch', (keys) => {
    if (!Array.isArray(keys) || keys.length > 160) return
    for (const key of keys) {
      const id = channel(user, key)
      if (!id || allowed.has(id)) continue
      allowed.add(id)
      socket.join(id)
      socket.emit(
        'history',
        history.filter((m) => m.id === id),
      )
    }
  })
  socket.on('post', (data, ack) => {
    if (typeof ack !== 'function') return
    const id = channel(user, data?.key)
    if (
      !allowed.has(id) ||
      typeof data?.text !== 'string' ||
      !data.text.trim() ||
      data.text.length > 1500
    )
      return ack(false)
    const message = {
      seq: ++sequence,
      id,
      user,
      text: data.text.trim(),
      time: Date.now(),
    }
    history.push(message)
    if (history.length > 2000) history.shift()
    io.to(id).emit('message', message)
    ack(true)
  })
})
server.listen(port, '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + port + '/'),
)
