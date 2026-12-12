(function worker(shell, tracks) {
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
})(...[{"version":"195e0da80412cc4a","paths":["/art/banner1.webp","/art/banner2.webp","/art/banner3.webp","/art/brush.png","/art/icon192.png","/art/icon512.png","/art/p1.webp","/art/p2.webp","/art/p3.webp","/art/p4.webp","/art/p5.webp","/art/p6.webp","/art/phone.webp","/art/s1.webp","/art/s10.webp","/art/s11.webp","/art/s12.webp","/art/s13.webp","/art/s14.webp","/art/s15.webp","/art/s16.webp","/art/s2.webp","/art/s3.webp","/art/s4.webp","/art/s5.webp","/art/s6.webp","/art/s7.webp","/art/s8.webp","/art/s9.webp","/assets/APEv2Parser-DAyTctiu.js","/assets/AbstractID3v1Parser-_ESO36JP.js","/assets/AiffParser-BvNdNzh1.js","/assets/AmrParser-BrJ8PZMF.js","/assets/AsfParser-DFisMjqv.js","/assets/BasicParser-DlDTCaSk.js","/assets/CafParser-WMgJSyP_.js","/assets/DsdiffParser-CWgY7tsB.js","/assets/DsfParser-CTNVeAsF.js","/assets/EmbeddedID3v2-DONjsog3.js","/assets/FlacParser-RX8CmOkN.js","/assets/FlacStream-DBCIvGfA.js","/assets/FrameParser-DI-MNMXz.js","/assets/ID3v2Parser-BZqQhOja.js","/assets/MP4Parser-BRtI7A4-.js","/assets/MatroskaParser-DFGz9NLF.js","/assets/MpegParser-CZwo6Z-2.js","/assets/MusepackParser-DRuwl5If.js","/assets/OggParser-Ct677b8i.js","/assets/TokenizerView-BI_d4zea.js","/assets/VorbisStream-C3YNylzj.js","/assets/WavPackParser-a_p_DAv_.js","/assets/WaveParser-CAHGXqNm.js","/assets/core-pv4S0cOn.js","/assets/id3v2-DmHQwe0L.js","/assets/index-BKcPDSes.js","/assets/index-KEUn8izM.css","/index.html","/manifest.webmanifest"]},{"version":"5fdecd1110f27fff","paths":["/music/1.mp3","/music/10.mp3","/music/11.mp3","/music/12.mp3","/music/2.mp3","/music/3.mp3","/music/4.mp3","/music/5.mp3","/music/6.mp3","/music/7.mp3","/music/8.mp3","/music/9.mp3"]}])
