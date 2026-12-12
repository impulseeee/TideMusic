// The only persistent identifiers are track IDs. Object URLs are session-local.
const urls = new Map()
const types = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
}

let connection
function openLibrary() {
  if (connection) return connection
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('tide-local-music', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('tracks', { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      db.onclose = () => {
        connection = undefined
      }
      resolve(db)
    }
  }).catch((error) => {
    connection = undefined
    throw error
  })
  return connection
}

// Resolve on commit, not request success. The browser can still abort on quota.
async function run(method, value) {
  const db = await openLibrary()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      'tracks',
      ['getAll', 'getKey'].includes(method) ? 'readonly' : 'readwrite',
    )
    const store = tx.objectStore('tracks')
    const request = value === undefined ? store[method]() : store[method](value)
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error || request.error)
  })
}

function toTrack({ audio, artwork, ...track }) {
  if (!urls.has(track.id)) {
    urls.set(track.id, {
      src: URL.createObjectURL(audio),
      cover: artwork ? URL.createObjectURL(artwork) : undefined,
    })
  }
  return { ...track, ...urls.get(track.id) }
}

/** Load local tracks after a page reload. Keep their IDs in queues and playlists. */
export async function loadLocal() {
  const records = await run('getAll')
  return records.sort((a, b) => b.addedAt - a.addedAt).map(toTrack)
}

/** Stop playing the track before deleting it. The original device file is untouched. */
export async function deleteLocal(id) {
  await run('delete', id)
  const media = urls.get(id)
  if (media) {
    URL.revokeObjectURL(media.src)
    if (media.cover) URL.revokeObjectURL(media.cover)
    urls.delete(id)
  }
}

// Hash in bounded chunks to deduplicate renamed files without loading a large
// lossless album into memory. On plain HTTP Web Crypto may be unavailable.
async function fileId(file) {
  if (!globalThis.crypto?.subtle) return `local:${file.size}:${file.lastModified}:${file.name}`
  const size = 4 * 1024 ** 2
  const hashes = new Uint8Array(32 * Math.ceil(file.size / size))
  for (let start = 0; start < file.size; start += size) {
    const bytes = await file.slice(start, start + size).arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    hashes.set(new Uint8Array(digest), (start / size) * 32)
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', hashes))
  return 'local:' + Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function probe(audio) {
  return new Promise((resolve, reject) => {
    const player = new Audio()
    const url = URL.createObjectURL(audio)
    const finish = (duration) => {
      clearTimeout(timer)
      player.onerror = player.onloadedmetadata = null
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(url)
      if (duration === null) reject(new Error('设备无法读取音频'))
      else resolve(Number.isFinite(duration) ? duration : 0)
    }
    // Some mobile browsers defer metadata loading until a user gesture.
    const timer = setTimeout(() => finish(0), 8000)
    player.preload = 'metadata'
    player.onloadedmetadata = () => finish(player.duration)
    player.onerror = () => finish(null)
    player.src = url
    player.load()
  })
}

function stem(file) {
  return file.name
    .replace(/\.[^.]+$/, '')
    .trim()
    .normalize()
}

async function tags(file) {
  const { parseBlob, selectCover, lyricsToLrc } = await import('music-metadata')
  const { common, format, native } = await parseBlob(file)
  const picture = selectCover(common.picture)
  const entries = common.lyrics || []
  const timed = entries
    .filter((tag) => tag.syncText?.length)
    .map((tag) => lyricsToLrc(tag))
    .find(Boolean)
  // Some MP3 encoders, including FFmpeg, store lyrics in a custom text frame.
  const custom = Object.values(native)
    .flat()
    .find((tag) => /^TXXX:(USLT|lyrics|unsyncedlyrics)$/i.test(tag.id) && typeof tag.value === 'string')
  return {
    title: common.title?.trim(),
    artist: common.artist?.trim() || common.albumartist?.trim(),
    album: common.album?.trim(),
    genre: common.genre?.[0],
    duration: format.duration,
    lyrics: timed || entries.find((tag) => tag.text)?.text || custom?.value,
    artwork: picture?.data?.length ? new Blob([picture.data], { type: picture.format }) : undefined,
  }
}

async function readLyrics(file) {
  if (file.size > 2 * 1024 ** 2) throw new Error('歌词文件过大')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let encoding = 'utf-8'
  if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le'
  if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be'
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes).trim()
  } catch {
    return new TextDecoder('gb18030').decode(bytes).trim()
  }
}

async function buildRecord(file, id, sidecar) {
  const ext = file.name.split('.').pop().toLowerCase()
  const type = Object.hasOwn(types, ext) ? types[ext] : file.type
  if (!type?.startsWith('audio/')) throw new Error('不支持的文件类型')
  const audio = file.slice(0, file.size, type)
  const seconds = await probe(audio)
  // A broken tag must not prevent playback of a valid audio file.
  const meta = await tags(file).catch(() => ({}))
  const duration = seconds || meta.duration
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('无法识别时长')
  const name = stem(file)
  const parts = name.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  return {
    id,
    source: 'local',
    audio,
    fileName: file.name,
    format: ext.toUpperCase(),
    size: file.size,
    title: meta.title || parts?.[2] || name,
    artist: meta.artist || parts?.[1] || '未知歌手',
    album: meta.album || '未知专辑',
    genre: meta.genre,
    duration,
    addedAt: Date.now(),
    artwork: meta.artwork,
    lyrics: sidecar || meta.lyrics,
  }
}

/**
 * Accept a FileList or File[]. Include same-name .lrc files in the selection
 * to override embedded lyrics. onProgress(done, total, fileName) counts audio.
 * Returns { tracks: new playable tracks only, duplicates: count, failed: names }.
 */
export async function importLocal(files, onProgress) {
  const tracks = []
  const failed = []
  const lyrics = new Map()
  const media = []
  let duplicates = 0
  for (const file of files) {
    if (/\.lrc$/i.test(file.name)) lyrics.set(stem(file).toLowerCase(), file)
    else media.push(file)
  }
  for (const [index, file] of media.entries()) {
    const key = stem(file).toLowerCase()
    const lrc = lyrics.get(key)
    try {
      if (!file.size) throw new Error('空文件')
      const id = await fileId(file)
      if (await run('getKey', id)) {
        duplicates++
        continue
      }
      const sidecar =
        lrc &&
        (await readLyrics(lrc).catch(() => {
          failed.push(lrc.name)
        }))
      const record = await buildRecord(file, id, sidecar)
      await run('add', record)
      tracks.push(toTrack(record))
    } catch (error) {
      if (error?.name === 'ConstraintError') duplicates++
      else failed.push(file.name)
    } finally {
      lyrics.delete(key)
      onProgress?.(index + 1, media.length, file.name)
    }
  }
  for (const file of lyrics.values()) failed.push(file.name)
  return { tracks, duplicates, failed }
}
