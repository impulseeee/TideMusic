import { useState, useRef, useEffect } from 'react'
import {
  Search,
  ChevronRight,
  ChevronLeft,
  Compass,
  ChartNoAxesColumn,
  ListMusic,
  Heart,
  Folder,
  Clock,
  Settings,
  Plus,
  Upload,
  User,
  Music2,
  RefreshCw,
  Play,
  X,
  Trash2,
} from 'lucide-react'
import { playlists, art, slides, catalogue, useApp } from './library'
import { Icon, TrackList, Tiles, PlayAll } from './parts'

const mainNav = [
  ['home', '发现音乐', Compass],
  ['charts', '排行榜', ChartNoAxesColumn],
  ['explore', '歌单广场', ListMusic],
]
const musicNav = [
  ['likes', '我喜欢', Heart],
  ['local', '本地音乐', Folder],
  ['recent', '最近播放', Clock],
]
const mobileNav = [
  ['home', '发现', Compass],
  mainNav[1],
  ['explore', '歌单', Music2],
  ['mine', '我的', User],
]

function Logo() {
  const { go } = useApp()
  return (
    <button className="brand" onClick={() => go('home')}>
      <img src="./art/icon192.png" alt="" />
      潮汐音乐
    </button>
  )
}
function NavButton({ item: [page, title, Symbol, id], mobile }) {
  const { go, route, lists } = useApp()
  let current = route.page
  if (mobile) {
    if (musicNav.some((n) => n[0] === current)) current = 'mine'
    if (current === 'list') current = lists.some((l) => l.id === route.arg) ? 'mine' : 'explore'
  }
  return (
    <button
      className="nav-link"
      onClick={() => go(page, id)}
      aria-current={current === page && (!id || id === route.arg) ? 'page' : undefined}
    >
      <Symbol />
      <span>{title}</span>
    </button>
  )
}
export function MyMusic() {
  const { lists, open } = useApp()
  return (
    <>
      <h3>我的音乐</h3>
      {musicNav.map((item) => (
        <NavButton item={item} key={item[0]} />
      ))}
      <h3>
        自建歌单
        <Icon label="新建歌单" onClick={() => open('create')}>
          <Plus />
        </Icon>
      </h3>
      {lists.map((list) => (
        <NavButton key={list.id} item={['list', list.title, ListMusic, list.id]} />
      ))}
    </>
  )
}
export function Sidebar() {
  const { open } = useApp()
  return (
    <aside>
      <Logo />
      <nav>
        {mainNav.map((item) => (
          <NavButton key={item[0]} item={item} />
        ))}
        <MyMusic />
      </nav>
      <button className="nav-link gear" onClick={() => open('settings')}>
        <Settings />
        设置
      </button>
    </aside>
  )
}
export function MobileNav() {
  return (
    <nav className="mobile-nav">
      {mobileNav.map((item) => (
        <NavButton key={item[0]} mobile item={item} />
      ))}
    </nav>
  )
}
export function Mine() {
  const { open } = useApp()
  return (
    <section className="mine">
      <div className="profile">
        <img className="avatar" src={art('s13')} alt="" />
        <h2>我的</h2>
        <Icon label="设置" onClick={() => open('settings')}>
          <Settings />
        </Icon>
      </div>
      <MyMusic />
    </section>
  )
}
export function Header() {
  const {
    route,
    go,
    back,
    forward,
    canBack,
    canForward,
    pick,
    importing,
    queries,
    setQueries,
    search,
  } = useApp()
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const input = useRef()
  const searchBox = useRef()
  useEffect(() => {
    setText(route.page === 'search' ? route.arg : '')
    setFocus(false)
  }, [route])
  useEffect(() => {
    const close = (e) => {
      if (!searchBox.current?.contains(e.target)) setFocus(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  function submit(term) {
    if (!term.trim()) return input.current.focus()
    setFocus(false)
    input.current.blur()
    search(term.trim())
  }
  return (
    <header className={focus ? 'editing' : ''}>
      <div className="arrows">
        <Icon label="后退" onClick={back} disabled={!canBack}>
          <ChevronLeft />
        </Icon>
        <Icon label="前进" onClick={forward} disabled={!canForward}>
          <ChevronRight />
        </Icon>
      </div>
      {route.page === 'list' ||
      route.page === 'search' ||
      musicNav.some((item) => item[0] === route.page) ? (
        <Icon label="返回" className="mobile-back" onClick={canBack ? back : () => go('home')}>
          <ChevronLeft />
        </Icon>
      ) : (
        <Logo />
      )}
      <form
        ref={searchBox}
        className="search"
        onSubmit={(e) => {
          e.preventDefault()
          submit(text)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            input.current.blur()
            setFocus(false)
          }
        }}
      >
        <Icon label="搜索" type="submit">
          <Search />
        </Icon>
        <input
          placeholder="搜索歌曲、歌手、专辑"
          ref={input}
          enterKeyHint="search"
          value={text}
          maxLength="120"
          aria-label="搜索歌曲、歌手、专辑"
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocus(true)}
        />
        {text && (
          <Icon
            label="清除搜索"
            type="button"
            onClick={() => {
              setText('')
              input.current.focus()
            }}
          >
            <X />
          </Icon>
        )}
        {focus && (
          <div className="suggest">
            {text.trim() && (
              <button type="button" className="search-text" onClick={() => submit(text)}>
                <Search />
                搜索 “{text.trim()}”
              </button>
            )}
            {queries.length > 0 && (
              <>
                <h3>
                  搜索历史
                  <Icon type="button" label="清空搜索历史" onClick={() => setQueries([])}>
                    <Trash2 />
                  </Icon>
                </h3>
                <div className="tags">
                  {queries.map((t) => (
                    <button type="button" key={t} onClick={() => submit(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
            <h3>试试搜索</h3>
            <div className="tags">
              {['海风来信', '钢琴', '爵士', '周杰伦', '林俊杰', 'Lo-fi'].map((t) => (
                <button type="button" key={t} onClick={() => submit(t)}>
                  {t}
                </button>
              ))}
            </div>
            <p>提交后同时搜索本地音乐、iTunes 和开放曲库</p>
          </div>
        )}
      </form>
      {focus && (
        <button className="cancel-search" onClick={() => setFocus(false)}>
          取消
        </button>
      )}
      <button className="import outline" onClick={pick} disabled={!!importing}>
        <Upload />
        {importing || '导入音乐'}
      </button>
      <button className="user" aria-label="我的音乐" onClick={() => go('mine')}>
        <img src={art('s13')} className="avatar" alt="" />
      </button>
    </header>
  )
}
function Banner() {
  const { player, lookup } = useApp()
  const [index, setIndex] = useState(0)
  const start = useRef(null)
  const slide = slides[index]
  return (
    <section
      aria-label="精选音乐"
      className={'hero slide' + index}
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current
        if (Math.abs(dx) > 40) setIndex((index + slides.length + (dx > 0 ? -1 : 1)) % slides.length)
      }}
    >
      <picture key={index}>
        {!index && <source media="(max-width:760px)" srcSet="./art/phone.webp" />}
        <img className="hero-art" src={slide.image} alt="" />
      </picture>
      <div className="hero-content" key={slide.title}>
        <h1 className={!index ? 'brush' : ''}>{slide.title}</h1>
        <p>{slide.desc}</p>
        <button
          className="start"
          onClick={() => {
            const songs = lookup(slide.ids)
            player.play(songs[0], songs)
          }}
        >
          <Play fill="currentColor" />
          立即播放
        </button>
      </div>
      <div className="dots">
        {slides.map((s, i) => (
          <button key={i} aria-label={s.title} aria-pressed={i === index} onClick={() => setIndex(i)} />
        ))}
      </div>
    </section>
  )
}
export function Home() {
  const { go } = useApp()
  const carousel = useRef()
  const [start, setStart] = useState(0)
  const songs = catalogue.slice(start).concat(catalogue.slice(0, start))
  function shift(dir) {
    const row = carousel.current
    const max = row.scrollWidth - row.clientWidth
    const target =
      dir === 1 && row.scrollLeft >= max - 2
        ? 0
        : dir === -1 && row.scrollLeft < 2
          ? max
          : row.scrollLeft + dir * row.clientWidth
    row.scrollTo({ left: target, behavior: 'smooth' })
  }
  return (
    <div className="home">
      <Banner />
      <section>
        <div className="section-heading">
          <h2>
            <button onClick={() => go('explore')}>
              推荐歌单
              <ChevronRight />
            </button>
          </h2>
          <div className="round-arrows">
            <Icon label="上一组歌单" onClick={() => shift(-1)}>
              <ChevronLeft />
            </Icon>
            <Icon label="下一组歌单" onClick={() => shift(1)}>
              <ChevronRight />
            </Icon>
          </div>
        </div>
        <Tiles items={playlists} carouselRef={carousel} />
      </section>
      <section className="for-you">
        <div className="section-heading">
          <h2>
            为你推荐
            <PlayAll tracks={songs} compact />
          </h2>
          <button className="refresh" onClick={() => setStart((start + 5) % songs.length)}>
            <RefreshCw key={start} />
            换一换
          </button>
        </div>
        <TrackList columns tracks={songs} />
      </section>
    </div>
  )
}
