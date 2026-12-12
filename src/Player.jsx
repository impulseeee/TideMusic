import { useRef, useEffect, useState, useMemo } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  ListEnd,
  Shuffle,
  Volume2,
  VolumeX,
  ListMusic,
  ChevronDown,
  Ellipsis,
  Timer,
  LoaderCircle,
  Music2,
} from 'lucide-react'
import { Icon, Cover, HeartButton, LinkOut } from './parts'
import { useApp, time, source } from './library'
import { modes, usePosition } from './usePlayer'

function PlayButton({ mini = false }) {
  const { player: p } = useApp()
  const Active = p.playing || p.loading ? Pause : Play
  return (
    <Icon
      className={mini ? 'mini-play' : 'play'}
      label={p.playing || p.loading ? '暂停' : '播放'}
      onClick={p.toggle}
    >
      {p.loading ? <LoaderCircle className="spin" /> : <Active fill="currentColor" />}
    </Icon>
  )
}
function QueueButton() {
  const { open } = useApp()
  return (
    <Icon label="播放列表" className="queue-btn" onClick={() => open('queue')}>
      <ListMusic />
    </Icon>
  )
}
function Transport({ expanded = false }) {
  const { player: p } = useApp()
  const Loop =
    p.mode === 'loop'
      ? Repeat
      : p.mode === 'one'
        ? Repeat1
        : p.mode === 'shuffle' && expanded
          ? Shuffle
          : ListEnd
  const next =
    p.mode === 'loop'
      ? 'one'
      : p.mode === 'one'
        ? 'once'
        : p.mode === 'once' && expanded
          ? 'shuffle'
          : 'loop'
  return (
    <div className="transport">
      <Icon label={modes[p.mode] + '，切换播放模式'} onClick={() => p.changeMode(next)}>
        <Loop />
      </Icon>
      <Icon label="上一首" onClick={() => p.skip(-1)}>
        <SkipBack className="filled" />
      </Icon>
      <PlayButton />
      <Icon label="下一首" onClick={() => p.skip(1)}>
        <SkipForward className="filled" />
      </Icon>
      {expanded ? (
        <QueueButton />
      ) : (
        <Icon
          label="随机播放"
          aria-pressed={p.mode === 'shuffle'}
          className={p.mode === 'shuffle' ? 'green' : ''}
          onClick={() => p.changeMode(p.mode === 'shuffle' ? 'loop' : 'shuffle')}
        >
          <Shuffle />
        </Icon>
      )}
    </div>
  )
}
function Progress() {
  const { player: p } = useApp()
  const val = Math.min(p.duration, usePosition())
  return (
    <div className="progress">
      <span>{time(val)}</span>
      <input
        aria-label="播放进度"
        aria-valuetext={time(val)}
        type="range"
        min="0"
        max={p.duration || 1}
        step="0.1"
        value={val}
        style={{ '--percent': (val / (p.duration || 1)) * 100 + '%' }}
        onChange={(e) => p.seek(Number(e.target.value))}
      />
      <span>{time(Math.round(p.duration))}</span>
    </div>
  )
}
function Volume() {
  const { player: p } = useApp()
  const previous = useRef(0.65)
  return (
    <div className="volume">
      <Icon
        label={p.volume ? '静音' : '恢复音量'}
        onClick={() => {
          if (p.volume) previous.current = p.volume
          p.setVolume(p.volume ? 0 : previous.current)
        }}
      >
        {p.volume ? <Volume2 /> : <VolumeX />}
      </Icon>
      <input
        type="range"
        aria-label="音量"
        min="0"
        max="1"
        step=".01"
        value={p.volume}
        style={{ '--percent': p.volume * 100 + '%' }}
        onChange={(e) => p.setVolume(Number(e.target.value))}
      />
    </div>
  )
}
export function Dock() {
  const { player: p, expand } = useApp()
  const song = p.current
  return (
    <footer>
      <div className="now">
        <button className="song-button" aria-label="展开播放器" onClick={() => expand('cover')}>
          <Cover song={song} />
          <span className="titles">
            <strong>{song.title}</strong>
            <small>
              {song.artist}
              {song.preview ? ' · 试听' : ''}
            </small>
          </span>
        </button>
        <HeartButton song={song} />
      </div>
      <div className="control-block">
        <Transport />
        <Progress />
      </div>
      <div className="utilities">
        <Icon label="歌词" className="words" onClick={() => expand('lyrics')}>
          词
        </Icon>
        <Volume />
        <PlayButton mini />
        <QueueButton />
      </div>
    </footer>
  )
}

function parseLyrics(body) {
  const lines = []
  const offset = Number(body.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0)
  for (const line of body.split(/\r?\n/)) {
    const tags = Array.from(line.matchAll(/\[(\d+):(\d{1,2})(?:[.:](\d+))?\]/g))
    const content = line.replace(/\[[^\]]+\]/g, '').trim()
    if (!content) continue
    for (const [, min, sec, ms] of tags)
      lines.push({
        at: Number(min) * 60 + Number(sec) + Number('0.' + (ms || 0)) - offset / 1000,
        content,
      })
  }
  return lines.sort((a, b) => a.at - b.at)
}

function Lyrics({ song }) {
  const { player: p } = useApp()
  const body = song.lyrics || ''
  const lines = useMemo(() => parseLyrics(body), [body])
  const position = usePosition()
  const index = lines.findLastIndex((l) => l.at <= position)
  const here = useRef()
  useEffect(() => {
    here.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [index])
  if (!body)
    return (
      <div className="no-lyrics">
        <Music2 />
        {song.source === 'builtin' ? '纯音乐，请欣赏' : '暂无歌词'}
        {song.source === 'local' && <small>导入时可同时选择同名 LRC 文件</small>}
      </div>
    )
  return (
    <div className="lyrics">
      {lines.length ? (
        lines.map((l, i) => (
          <button
            key={i}
            ref={i === index ? here : null}
            className={i === index ? 'active' : ''}
            onClick={() => p.seek(l.at)}
          >
            {l.content}
          </button>
        ))
      ) : (
        <p>{body}</p>
      )}
    </div>
  )
}
export function FullPlayer({ initial }) {
  const { player: p, expand, open } = useApp()
  const [lyrics, setLyrics] = useState(initial === 'lyrics')
  const [, refresh] = useState(0)
  useEffect(() => {
    if (typeof p.sleep !== 'number') return
    const tick = setInterval(() => refresh((n) => n + 1), 10000)
    return () => clearInterval(tick)
  }, [p.sleep])
  const song = p.current
  return (
    <div className="full" role="dialog" aria-label="正在播放">
      <Cover song={song} className="backdrop" />
      <div className="full-inner">
        <div className="player-nav">
          <Icon label="收起播放器" onClick={() => expand(null)}>
            <ChevronDown />
          </Icon>
          <div>
            <button className={!lyrics ? 'selected' : ''} onClick={() => setLyrics(false)}>
              歌曲
            </button>
            <button className={lyrics ? 'selected' : ''} onClick={() => setLyrics(true)}>
              歌词
            </button>
          </div>
          <Icon label="歌曲操作" onClick={() => open('more', song)}>
            <Ellipsis />
          </Icon>
        </div>
        <div className="album">
          {lyrics ? (
            <Lyrics song={song} />
          ) : (
            <button className="cover-switch" aria-label="查看歌词" onClick={() => setLyrics(true)}>
              <Cover song={song} />
            </button>
          )}
        </div>
        <div className="player-label">
          <div className="titles">
            <strong>{song.title}</strong>
            <small>
              {song.artist} · {song.preview ? '试听' : song.album || source(song)}
            </small>
          </div>
          <HeartButton song={song} />
        </div>
        {song.link && (
          <div className="full-source">
            <span>{song.preview ? '试听由 iTunes 提供' : '开放授权音乐'}</span>
            <LinkOut song={song} />
          </div>
        )}
        <Progress />
        <Transport expanded />
        <div className="minor-controls">
          <button onClick={() => open('rate')}>{p.rate}×</button>
          <Volume />
          <button
            aria-label="定时关闭"
            className={p.sleep ? 'green' : ''}
            onClick={() => open('timer')}
          >
            <Timer />
            {p.sleep
              ? p.sleep === 'end'
                ? '本首'
                : Math.max(1, Math.ceil((p.sleep - Date.now()) / 60000)) + ' 分钟'
              : '定时'}
          </button>
        </div>
      </div>
    </div>
  )
}
