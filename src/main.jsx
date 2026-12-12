import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { Context, catalogue, initialLists, useSaved, isRemote } from './library'
import { loadLocal, importLocal, deleteLocal } from './local'
import { usePlayer } from './usePlayer'
import { Sidebar, Header, Home, MobileNav, Mine } from './Shell'
import { SearchResults, Charts, Explore, Collection } from './Pages'
import { Dock, FullPlayer } from './Player'
import { Sheet } from './Sheets'
import './style.css'
import './registerSW'

function App() {
  const [routes, setRoutes] = useState([{ page: 'home' }])
  const [index, setIndex] = useState(0)
  const route = routes[index]
  const navSession = useRef(Date.now())
  useEffect(() => {
    const session = navSession.current
    window.history.replaceState({ session, index: 0 }, '')
    const pop = (e) => {
      setSheet(null)
      expand(null)
      setIndex(e.state?.session === session ? e.state.index : 0)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  const [likes, setLikes] = useSaved('likes', [])
  const [history, setHistory] = useSaved('history', [])
  const [counts, setCounts] = useSaved('counts', {})
  const [lists, setLists] = useSaved('lists', initialLists)
  const [queries, setQueries] = useSaved('queries', [])
  const [external, setExternal] = useSaved('external', {})
  const [local, setLocal] = useState([])
  const [sheet, setSheet] = useState(null)
  const [expanded, expand] = useState(null)
  const [message, setMessage] = useState('')
  const [ready, setReady] = useState(false)
  const [importing, setImporting] = useState('')
  const [drag, setDrag] = useState(false)
  const [revision, setRevision] = useState(0)
  const toastTimer = useRef()
  const picker = useRef()
  const scroll = useRef()
  const toast = useCallback((text) => {
    setMessage(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setMessage(''), 2600)
  }, [])
  const all = useMemo(
    () => new Map([...catalogue, ...local, ...Object.values(external)].map((t) => [t.id, t])),
    [local, external],
  )
  function lookup(ids) {
    return ids.map((id) => all.get(id)).filter(Boolean)
  }
  function remember(tracks) {
    const records = tracks.filter(isRemote)
    if (records.length)
      setExternal((old) => ({ ...old, ...Object.fromEntries(records.map((t) => [t.id, t])) }))
  }
  function onListen(t) {
    setHistory((h) => [t.id, ...h.filter((id) => id !== t.id)].slice(0, 200))
    setCounts((c) => ({ ...c, [t.id]: (c[t.id] || 0) + 1 }))
  }
  const player = usePlayer({ ready, lookup, onListen, remember, toast })
  function open(name, item) {
    setSheet({ name, item })
  }
  function close() {
    setSheet(null)
  }
  function notify(text) {
    close()
    toast(text)
  }
  function go(page, arg) {
    close()
    expand(null)
    scroll.current?.scrollTo(0, 0)
    if (route.page === page && route.arg === arg) return
    setRoutes([...routes.slice(0, index + 1), { page, arg }])
    window.history.pushState({ session: navSession.current, index: index + 1 }, '')
    setIndex(index + 1)
  }
  function back() {
    if (index) window.history.back()
  }
  function forward() {
    if (index < routes.length - 1) window.history.forward()
  }
  function search(term) {
    setQueries((prev) => [term, ...prev.filter((s) => s !== term)].slice(0, 8))
    setRevision((n) => n + 1)
    go('search', term)
  }
  useEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [route])
  useEffect(() => {
    loadLocal()
      .then(setLocal)
      .catch(() => toast('本地存储不可用，请检查浏览器设置'))
      .finally(() => setReady(true))
  }, [])
  useEffect(() => {
    function key(e) {
      if (sheet || e.target.closest('input,textarea,select,[contenteditable]')) return
      if (e.key === 'Escape' && expanded) expand(null)
      if (e.code === 'Space' && !e.target.closest('button,a')) {
        e.preventDefault()
        player.toggle()
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        player.skip(1)
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        player.skip(-1)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  function like(song) {
    const yes = likes.includes(song.id)
    remember([song])
    setLikes(yes ? likes.filter((id) => id !== song.id) : [song.id, ...likes])
    toast(yes ? '已取消喜欢' : '已添加到我喜欢')
  }
  function pick() {
    if (importing) return toast('正在导入音乐')
    picker.current.click()
  }
  async function handleFiles(files) {
    if (!files.length || importing) return
    setImporting('导入中')
    try {
      const result = await importLocal(files, (n, total) => setImporting(n + '/' + total))
      setLocal((old) => [...result.tracks.reverse(), ...old])
      go('local')
      const summary =
        '已导入 ' +
        result.tracks.length +
        ' 首' +
        (result.duplicates ? '，跳过 ' + result.duplicates + ' 首重复歌曲' : '')
      if (result.failed.length) open('report', { summary, failed: result.failed })
      else toast(summary)
    } catch {
      toast('导入失败，请检查可用存储空间')
    } finally {
      setImporting('')
    }
  }
  async function removeFile(t) {
    try {
      if (player.current.id === t.id || player.queue.some((s) => s.id === t.id)) player.remove(t.id)
      await deleteLocal(t.id)
      setLocal((l) => l.filter((s) => s.id !== t.id))
      setHistory((h) => h.filter((id) => id !== t.id))
      setLikes((h) => h.filter((id) => id !== t.id))
      setCounts((c) => {
        const next = { ...c }
        delete next[t.id]
        return next
      })
      setLists((ls) => ls.map((l) => ({ ...l, ids: l.ids.filter((id) => id !== t.id) })))
      notify('本地副本已删除')
    } catch {
      notify('删除失败，请稍后再试')
    }
  }
  const value = {
    player,
    open,
    close,
    notify,
    go,
    route,
    canBack: index > 0,
    canForward: index < routes.length - 1,
    back,
    forward,
    likes,
    like,
    history,
    setHistory,
    counts,
    lists,
    setLists,
    local,
    lookup,
    sheet,
    expand,
    toast,
    pick,
    importing,
    removeFile,
    remember,
    queries,
    setQueries,
    search,
  }
  const Page =
    { home: Home, mine: Mine, charts: Charts, explore: Explore, search: SearchResults }[route.page] ||
    Collection
  return (
    <Context.Provider value={value}>
      <div
        className="app"
        aria-hidden={expanded ? true : undefined}
        inert={!!expanded}
        onDragOver={(e) => {
          e.preventDefault()
          if (e.dataTransfer.types.includes('Files')) setDrag(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          handleFiles(Array.from(e.dataTransfer.files))
        }}
      >
        <Sidebar />
        <main>
          <Header />
          <div className="scroll" ref={scroll}>
            <Page key={index + '-' + revision} />
          </div>
        </main>
        <div className="dock">
          <Dock />
          <MobileNav />
        </div>
        {drag && <div className="drop">松开即可导入音乐</div>}
      </div>
      <input
        type="file"
        ref={picker}
        multiple
        hidden
        accept="audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.oga,.opus,.webm,.aif,.aiff,.lrc"
        onChange={(e) => {
          handleFiles(Array.from(e.target.files))
          e.target.value = ''
        }}
      />
      {expanded && <FullPlayer initial={expanded} />}
      {sheet && <Sheet key={sheet.name} />}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
