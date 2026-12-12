// Only search on explicit submission. Both catalogues support CORS, including
// their public metadata endpoints, so a static deployment needs no API key.
async function getJSON(url, signal) {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

async function apple(term, signal, page) {
  const offset = (page - 1) * 30
  if (offset >= 200) return { tracks: [], more: false }
  // iTunes Search ignores the offset parameter. Keep the initial request small,
  // then page through a single cacheable ranked response (API limit: 200).
  const limit = page === 1 ? '30' : '200'
  const params = new URLSearchParams({ term, media: 'music', entity: 'song', country: 'tw', limit })
  const data = await getJSON('https://itunes.apple.com/search?' + params, signal)
  const results = data.results.slice(0, 200)
  const tracks = []
  const ids = new Set()
  for (const item of results.slice(offset, offset + 30)) {
    if (item.kind !== 'song' || !item.trackId || ids.has(item.trackId)) continue
    if (
      !/^https:\/\/[\w.-]+\.(?:itunes\.apple\.com|mzstatic\.com)\//i.test(item.previewUrl) ||
      !/^https:\/\/(music|itunes)\.apple\.com\//i.test(item.trackViewUrl)
    )
      continue
    const art = /^https:\/\/[\w.-]+\.mzstatic\.com\//i.test(item.artworkUrl100)
      ? item.artworkUrl100
      : ''
    ids.add(item.trackId)
    tracks.push({
      id: 'itunes-' + item.trackId,
      title: item.trackName,
      artist: item.artistName,
      album: item.collectionName || '',
      src: item.previewUrl,
      cover: art.replace('100x100bb', '500x500bb'),
      // trackTimeMillis describes the original release, not the preview.
      // Use the audio element's loadedmetadata event for precise clip length.
      duration: Math.min(30, (item.trackTimeMillis || 30000) / 1000),
      genre: item.primaryGenreName || '',
      source: 'itunes',
      preview: true,
      link: item.trackViewUrl,
      credit: '试听由 iTunes 提供 · Provided courtesy of iTunes',
    })
  }
  return { tracks, more: page === 1 ? results.length >= 30 : results.length > offset + 30 }
}

const archiveTerms = new Map(
  Object.entries({
    钢琴: 'piano',
    纯音乐: 'instrumental',
    轻音乐: 'instrumental',
    爵士: 'jazz',
    爵士乐: 'jazz',
    古典: 'classical',
    古典音乐: 'classical',
    电子: 'electronic',
    电子乐: 'electronic',
    电音: 'electronic',
    摇滚: 'rock',
    民谣: 'folk',
    流行: 'pop',
    蓝调: 'blues',
    说唱: 'rap',
    嘻哈: 'hip hop',
    吉他: 'guitar',
    小提琴: 'violin',
    乡村: 'country',
    雷鬼: 'reggae',
    舞曲: 'dance',
    莫扎特: 'Mozart',
    贝多芬: 'Beethoven',
    肖邦: 'Chopin',
    巴赫: 'Bach',
    睡眠: 'sleep',
    助眠: 'sleep',
    放松: 'relax',
    冥想: 'meditation',
    海浪: 'ocean',
  }),
)

const clean = (value) => String(Array.isArray(value) ? value.join('、') : value || '').trim()
const seconds = (value) =>
  clean(value)
    .split(':')
    .reduce((time, n) => time * 60 + Number(n), 0)

async function readAlbum(id, signal) {
  const { metadata, files } = await getJSON('https://archive.org/metadata/' + id, signal)
  const license = clean(metadata.licenseurl).replace(/^http:/i, 'https:')
  if (
    !/^https:\/\/creativecommons\.org\/(licenses\/by[\w-]*|publicdomain\/(mark|zero))\//i.test(license)
  )
    return []
  // Many Archive records contain several encodings of each track.
  const songs = files.filter(
    (f) =>
      /\.mp3$/i.test(f.name) &&
      !f.private &&
      !f.name.split('/').includes('..') &&
      Number.isFinite(seconds(f.length)) &&
      seconds(f.length) > 0,
  )
  const originals = songs.filter((f) => f.source === 'original')
  return (originals.length ? originals : songs).slice(0, 25).map((file) => {
    const path = file.name.split('/').map(encodeURIComponent).join('/')
    return {
      id: 'archive-' + id + '/' + path,
      title: clean(file.title) || file.name.replace(/\.mp3$/i, '').replaceAll('_', ' '),
      artist: clean(file.artist || file.creator || metadata.creator) || '未知艺人',
      album: clean(file.album || metadata.title),
      src: 'https://archive.org/download/' + id + '/' + path,
      cover: 'https://archive.org/services/img/' + id,
      duration: Math.round(seconds(file.length)),
      genre: clean(file.genre),
      source: 'archive',
      preview: false,
      link: 'https://archive.org/details/' + id,
      credit: 'Internet Archive · ' + license,
      license,
    }
  })
}

async function archive(term, signal, page) {
  const text = (archiveTerms.get(term) || term).replace(/["\\\x00-\x1f]/g, ' ').trim()
  if (!text) return { tracks: [], more: false }
  // Limit full-track streaming to public, explicitly CC-licensed music records.
  const params = new URLSearchParams({
    q:
      '(title:("' +
      text +
      '") OR creator:("' +
      text +
      '")) AND (collection:netlabels OR collection:freemusicarchive) AND mediatype:audio AND licenseurl:*creativecommons.org* AND format:*MP3*',
    'fl[]': 'identifier',
    'sort[]': 'downloads desc',
    rows: '4',
    output: 'json',
  })
  if (page > 1) params.set('page', String(page))
  const { response } = await getJSON('https://archive.org/advancedsearch.php?' + params, signal)
  const ids = response.docs.map((doc) => doc.identifier).filter((id) => /^[\w-][\w.-]+$/.test(id))
  const albums = await Promise.allSettled(ids.map((id) => readAlbum(id, signal)))
  if (ids.length && albums.every((a) => a.status === 'rejected')) throw new Error('metadata')
  return {
    tracks: albums.flatMap((a) => (a.status === 'fulfilled' ? a.value : [])),
    more: page * 4 < response.numFound,
  }
}

async function lookup(provider, term, signal, page, limit, error) {
  const controller = new AbortController()
  const stop = () => controller.abort()
  const timer = setTimeout(stop, limit)
  signal?.addEventListener('abort', stop, { once: true })
  try {
    return { ...(await provider(term, controller.signal, page)), errors: [] }
  } catch {
    return { tracks: [], errors: [error], more: false }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

export async function searchOnline(term, signal, onPartial, page = 1) {
  const query = String(term || '')
    .trim()
    .slice(0, 120)
  const empty = { tracks: [], errors: [], hasMore: { itunes: false, archive: false } }
  if (!query || signal?.aborted || !Number.isSafeInteger(page) || page < 1) return empty
  const sources = [
    lookup(apple, query, signal, page, 8000, 'iTunes 试听暂时不可用'),
    lookup(archive, query, signal, page, 8500, '开放曲库暂时不可用'),
  ]
  const first = await Promise.race(sources)
  if (first.tracks.length && !signal?.aborted)
    onPartial?.({ tracks: first.tracks, errors: first.errors })
  const results = await Promise.all(sources)
  if (signal?.aborted) return empty
  return {
    tracks: results.flatMap((r) => r.tracks),
    errors: results.flatMap((r) => r.errors),
    hasMore: { itunes: results[0].more, archive: results[1].more },
  }
}
