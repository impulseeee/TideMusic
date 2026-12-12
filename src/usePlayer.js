import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { catalogue, useSaved, read, save, coverFallback } from './library'

export const modes = { loop: '列表循环', once: '顺序播放', one: '单曲循环', shuffle: '随机播放' }
const media = new Audio()
media.preload = 'metadata'

// Only the seek bar and lyrics need frame-by-frame playback updates.
let position = 0
const subscribers = new Set()
function setPosition(value) {
  if (value === position) return
  position = value
  subscribers.forEach((fn) => fn())
}
function subscribe(fn) {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}
export function usePosition() {
  return useSyncExternalStore(subscribe, () => position)
}
const finite = (n) => Number.isFinite(n) && n > 0
export function usePlayer({ lookup, ready, remember, onListen, toast }) {
  const [queue, setQueue] = useState(catalogue)
  const [current, setCurrent] = useState(catalogue[0])
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useSaved('mode', 'loop')
  const [rate, setRate] = useSaved('rate', 1)
  const [volume, setVolume] = useSaved('volume', 0.65)
  const [sleep, setSleep] = useState(null)
  const [duration, setDuration] = useState(0)
  const latest = useRef({})
  const pendingSeek = useRef(0)
  const initialized = useRef(false)
  const recorded = useRef(false)
  const shuffleHistory = useRef([])
  const lastStored = useRef(0)

  function prepare(t, offset = 0, load = true) {
    media.pause()
    recorded.current = false
    pendingSeek.current = offset
    setCurrent(t)
    setDuration(0)
    setPosition(offset)
    setLoading(false)
    media.preload = load && !t.link ? 'metadata' : 'none'
    media.src = t.src
    media.defaultPlaybackRate = rate
    media.playbackRate = rate
    save('offset', { id: t.id, sec: offset })
  }
  function resume(fresh = false) {
    if (!fresh && (media.error || !media.getAttribute('src'))) prepare(current, position)
    if (media.ended) media.currentTime = 0
    setLoading(true)
    media.play().catch((e) => {
      if (e.name === 'AbortError') return
      setLoading(false)
      if (e.name === 'NotAllowedError') toast('请再点一次播放')
      else if (!media.error) toast('暂时无法播放，请检查音源或网络')
    })
  }
  function play(t, items) {
    if (!t) return
    if (items?.length) {
      const list = items.filter((song) => !song.preview || song.id === t.id)
      setQueue(t.preview ? [t] : list)
      shuffleHistory.current = []
      remember(t.preview ? [t] : list)
    }
    prepare(t)
    resume(true)
  }
  function toggle() {
    if (!media.paused || loading) {
      media.pause()
      setLoading(false)
    } else resume()
  }
  function seek(to) {
    const sec = Math.max(0, Math.min(to, duration || current.duration))
    if (media.readyState > 0) media.currentTime = sec
    else {
      pendingSeek.current = sec
      media.preload = 'metadata'
    }
    setPosition(sec)
    save('offset', { id: current.id, sec })
  }
  function skip(step, ended = false) {
    const pos = queue.findIndex((t) => t.id === current.id)
    if (
      ended &&
      (current.preview || sleep === 'end' || (mode === 'once' && pos === queue.length - 1))
    ) {
      if (sleep === 'end') setSleep(null)
      media.pause()
      seek(0)
      return
    }
    if (ended && mode === 'one') {
      play(current)
      return
    }
    let i = (pos + step + queue.length) % queue.length
    if (mode === 'shuffle' && queue.length > 1) {
      const history = shuffleHistory.current
      const prev = step < 0 && history.pop()
      if (prev && queue.some((t) => t.id === prev)) i = queue.findIndex((t) => t.id === prev)
      else {
        if (step > 0) history.push(current.id)
        i = (pos + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length
      }
    }
    play(queue[i])
  }
  function insert(t, asNext = false) {
    if (t.id === current.id) return toast('当前歌曲已在播放列表中')
    const updated = queue.filter((q) => q.id !== t.id)
    updated.splice(asNext ? updated.findIndex((q) => q.id === current.id) + 1 : updated.length, 0, t)
    setQueue(updated)
    remember([t])
    toast(asNext ? '已设为下一首' : '已加入播放列表')
  }
  function remove(id) {
    const list = queue.filter((t) => t.id !== id)
    if (!list.length) {
      setQueue(catalogue)
      prepare(catalogue[0])
      return
    }
    if (id === current.id) {
      const t = list[queue.indexOf(current) % list.length] || list[0]
      if (playing) play(t)
      else prepare(t)
    }
    setQueue(list)
  }
  function changeMode(next) {
    setMode(next)
    toast(modes[next])
  }
  function timer(minutes) {
    setSleep(minutes === 'end' ? 'end' : minutes ? Date.now() + minutes * 60000 : null)
    toast(minutes === 'end' ? '本首结束后暂停' : minutes ? minutes + ' 分钟后暂停' : '定时已关闭')
  }

  latest.current = { current, onListen, skip, toggle, seek, resume, toast, ready, lookup }
  useEffect(() => {
    if (!ready || initialized.current) return
    initialized.current = true
    const session = read('session', {})
    const items = lookup(session.ids || [])
    const song = items.find((t) => t.id === session.id) || items[0] || catalogue[0]
    if (items.length) setQueue(items)
    const offset = read('offset', {})
    prepare(song, offset.id === song.id && offset.sec < song.duration - 1 ? offset.sec : 0, false)
  }, [ready])
  useEffect(() => {
    if (ready) save('session', { ids: queue.map((t) => t.id), id: current.id })
  }, [queue, current])
  useEffect(() => {
    media.volume = volume
    media.muted = volume === 0
  }, [volume])
  useEffect(() => {
    media.playbackRate = rate
  }, [rate])
  useEffect(() => {
    if (typeof sleep !== 'number') return
    function stop() {
      if (Date.now() < sleep) return
      setSleep(null)
      media.pause()
      latest.current.toast('定时结束，已暂停')
    }
    const tick = setInterval(stop, 1000)
    document.addEventListener('visibilitychange', stop)
    return () => {
      clearInterval(tick)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [sleep])
  useEffect(() => {
    const storePosition = () => {
      if (media.readyState) save('offset', { id: latest.current.current.id, sec: media.currentTime })
    }
    media.onloadedmetadata = () => {
      if (finite(media.duration)) setDuration(media.duration)
      if (pendingSeek.current) media.currentTime = pendingSeek.current
      pendingSeek.current = 0
    }
    media.ondurationchange = () => {
      if (finite(media.duration)) setDuration(media.duration)
    }
    media.ontimeupdate = () => {
      if (!media.readyState) return
      setPosition(media.currentTime)
      if (Date.now() - lastStored.current > 2500) {
        storePosition()
        lastStored.current = Date.now()
      }
    }
    media.onplaying = () => {
      setPlaying(true)
      setLoading(false)
      const { current, onListen } = latest.current
      if (!recorded.current) {
        recorded.current = true
        onListen(current)
      }
    }
    media.onwaiting = () => {
      if (!media.paused) setLoading(true)
    }
    media.onpause = () => {
      if (media.paused) {
        setPlaying(false)
        setLoading(false)
        storePosition()
      }
    }
    media.onended = () => latest.current.skip(1, true)
    media.onerror = () => {
      setPlaying(false)
      setLoading(false)
      latest.current.toast('无法播放，请检查网络或文件格式')
    }
    window.addEventListener('pagehide', storePosition)
    if ('mediaSession' in navigator) {
      const actions = {
        play: () => latest.current.resume(),
        pause: () => media.pause(),
        nexttrack: () => latest.current.skip(1),
        previoustrack: () => latest.current.skip(-1),
        seekto: (e) => latest.current.seek(e.seekTime),
      }
      for (const [key, handler] of Object.entries(actions)) {
        try {
          navigator.mediaSession.setActionHandler(key, handler)
        } catch {}
      }
    }
    return () => {
      window.removeEventListener('pagehide', storePosition)
    }
  }, [])
  useEffect(() => {
    document.title = playing ? current.title + ' - ' + current.artist + ' · 潮汐音乐' : '潮汐音乐'
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.album,
        artwork: [{ src: current.cover || coverFallback }],
      })
    }
  }, [current, playing])
  return {
    current,
    queue,
    get position() {
      return position
    },
    duration: duration || current.duration,
    playing,
    loading,
    mode,
    changeMode,
    rate,
    setRate,
    volume,
    setVolume,
    sleep,
    timer,
    play,
    toggle,
    seek,
    skip,
    insert,
    remove,
    clearOthers: () => setQueue([current]),
  }
}
