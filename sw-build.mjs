// Run after Vite. Cache only known release files, never arbitrary requests.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'

const files = (await readdir('dist', { recursive: true }))
  .map((name) => name.split(sep).join('/'))
  .sort()
const shell = files.filter(
  (name) =>
    /^(?:index\.html|manifest\.webmanifest|favicon\.(?:ico|png|svg))$/.test(name) ||
    /^(?:art|assets)\/.+\.(?:js|css|woff2?|ttf|svg|png|jpe?g|webp|avif|gif)$/i.test(name),
)
const tracks = files.filter((name) => /^music\/.+\.mp3$/i.test(name))

async function bundle(names) {
  const hash = createHash('sha256')
  for (const name of names) {
    hash.update(name)
    hash.update(await readFile(join('dist', name)))
  }
  return {
    version: hash.digest('hex').slice(0, 16),
    paths: names.map((name) => '/' + name.split('/').map(encodeURIComponent).join('/')),
  }
}

function worker(shell, tracks) {
  // Keep the cache scoped to this deployment, including GitHub Pages subpaths.
  const scopePath = new URL(self.registration.scope).pathname
  for (const group of [shell, tracks]) {
    group.paths = group.paths.map((path) => scopePath + path.slice(1))
  }
  const prefix = 'tide-music-v1-' + encodeURIComponent(scopePath) + '-'
  const appCache = prefix + 'app-' + shell.version
  const musicCache = prefix + 'mp3-' + tracks.version

  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(appCache)
        await cache.addAll(
          shell.paths.map(
            (path) =>
              new Request(path, {
                cache: 'reload',
                redirect: 'error',
              }),
          ),
        )
      })(),
    )
  })

  // Wait for old tabs to close before removing their code-split chunks.
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        const names = await caches.keys()
        await Promise.all(
          names
            .filter((name) => name.startsWith(prefix) && name !== appCache && name !== musicCache)
            .map((name) => caches.delete(name)),
        )
        await self.clients.claim()
      })(),
    )
  })

  // HTMLAudioElement sends byte ranges, including suffix and open-ended
  // requests. Cache only full files and synthesize the requested slice.
  async function withRange(response, range) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range)
    if (!match || (!match[1] && !match[2])) return response
    const length = Number(response.headers.get('Content-Length'))
    const headers = new Headers({ 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' })
    // Allow the first play to start immediately, before caching finishes.
    if (match[1] === '0' && !match[2] && length > 0 && !response.headers.has('Content-Encoding')) {
      headers.set('Content-Range', `bytes 0-${length - 1}/${length}`)
      headers.set('Content-Length', String(length))
      return new Response(response.body, { status: 206, headers })
    }
    const blob = await response.blob()
    const size = blob.size
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
    if (start > end || start >= size) {
      headers.set('Content-Range', `bytes */${size}`)
      return new Response(null, { status: 416, headers })
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    headers.set('Content-Length', String(end - start + 1))
    return new Response(blob.slice(start, end + 1), { status: 206, headers })
  }

  const pending = new Map()
  async function music(event, path) {
    const cache = await caches.open(musicCache)
    if (pending.has(path)) await pending.get(path)
    let response = await cache.match(path)
    if (!response) {
      // Drop Range to ensure a complete, cacheable HTTP 200 response even
      // when the first request is a seek or Safari's two-byte metadata probe.
      response = await fetch(path, { redirect: 'error' })
      if (
        response.status !== 200 ||
        response.headers.has('Content-Range') ||
        !/^(audio\/|application\/octet-stream)/i.test(response.headers.get('Content-Type'))
      ) {
        return response
      }
      const save = cache
        .put(path, response.clone())
        .catch(() => {}) // Quota errors should not interrupt playback.
        .finally(() => pending.delete(path))
      pending.set(path, save)
      event.waitUntil(save)
    }
    return withRange(response, event.request.headers.get('Range'))
  }

  self.addEventListener('fetch', (event) => {
    const { request } = event
    const url = new URL(request.url)
    if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return
    const path = url.pathname === scopePath ? scopePath + 'index.html' : url.pathname
    if (shell.paths.includes(path)) {
      event.respondWith(
        caches.match(path, { cacheName: appCache }).then((cached) => cached || fetch(request)),
      )
    } else if (tracks.paths.includes(path)) {
      event.respondWith(music(event, path).catch(() => fetch(request)))
    }
  })
}

const data = JSON.stringify([await bundle(shell), await bundle(tracks)])
await writeFile('dist/sw.js', `(${worker})(...${data})\n`)
console.log(`PWA: ${shell.length} shell assets, ${tracks.length} songs available on demand.`)
