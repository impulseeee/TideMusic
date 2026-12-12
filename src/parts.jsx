import { Play, Heart, Ellipsis, Music2, ArrowUpRight, AudioLines } from 'lucide-react'
import { useApp, time, coverFallback } from './library'

export function Icon({ label, children, className = '', ...props }) {
  return (
    <button className={'icon ' + className} aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}
export function Cover({ song, className = '', ...props }) {
  return (
    <img
      src={song?.cover || coverFallback}
      alt=""
      draggable={false}
      className={'cover ' + className}
      onError={(e) => {
        if (!e.target.src.endsWith(coverFallback)) e.target.src = coverFallback
      }}
      {...props}
    />
  )
}
export function HeartButton({ song }) {
  const { likes, like } = useApp()
  const on = likes.includes(song.id)
  return (
    <Icon
      label={on ? '取消喜欢' : '喜欢'}
      aria-pressed={on}
      className={'heart ' + (on ? 'liked' : '')}
      onClick={() => like(song)}
    >
      <Heart fill={on ? 'currentColor' : 'none'} />
    </Icon>
  )
}
export function LinkOut({ song }) {
  return (
    <a className="out" href={song.link} target="_blank" rel="noopener noreferrer">
      {song.preview ? 'Apple Music' : 'Internet Archive'}
      <ArrowUpRight />
    </a>
  )
}
export function TrackList({ tracks, columns = false, rank = false, counts }) {
  const { player: p, open } = useApp()
  return (
    <div className={'tracks ' + (columns ? 'columns' : '')}>
      {tracks.map((t, i) => {
        const active = t.id === p.current.id && (p.playing || p.loading)
        return (
          <div key={t.id} className={'track ' + (active ? 'active ' : '') + (t.link ? 'remote' : '')}>
            {rank && (
              <b className={'rank ' + (i < 3 ? 'green' : '')}>{String(i + 1).padStart(2, '0')}</b>
            )}
            <button
              className="song-button"
              aria-label={(active ? '暂停 ' : '播放 ') + t.title + ' - ' + t.artist}
              onClick={() =>
                active || (t.id === p.current.id && p.position > 0) ? p.toggle() : p.play(t, tracks)
              }
            >
              <span className="thumb">
                <Cover song={t} loading="lazy" />
                <span className="hover-play">{active ? <AudioLines /> : <Play fill="white" />}</span>
              </span>
              <span className="titles">
                <strong>{t.title}</strong>
                <small>
                  {t.artist}
                  {counts ? ' · ' + counts[t.id] + ' 次' : ''}
                </small>
              </span>
            </button>
            {t.link && (
              <div className="sourcelink">
                <small>{t.preview ? '试听' : '全曲'}</small>
                <LinkOut song={t} />
              </div>
            )}
            <HeartButton song={t} />
            <span className="duration">{time(Math.round(t.duration))}</span>
            <Icon label={t.title + ' 更多'} onClick={() => open('more', t)}>
              <Ellipsis />
            </Icon>
          </div>
        )
      })}
    </div>
  )
}
export function PlayAll({ tracks, compact = false }) {
  const { player } = useApp()
  const songs = tracks.filter((t) => !t.preview)
  if (!songs.length) return null
  const onClick = () => player.play(songs[0], songs)
  return compact ? (
    <Icon className="small-play" label="播放全部" onClick={onClick}>
      <Play fill="currentColor" />
    </Icon>
  ) : (
    <button className="primary" onClick={onClick}>
      <Play fill="currentColor" />
      播放全部
    </button>
  )
}
export function Tiles({ items, carouselRef }) {
  const { go, lookup, player } = useApp()
  return (
    <div className={'tiles ' + (carouselRef ? 'scroll-tiles' : '')} ref={carouselRef}>
      {items.map((item) => {
        const tracks = lookup(item.ids)
        return (
          <div className="tile" key={item.id}>
            <button onClick={() => go('list', item.id)}>
              <Cover song={item.cover ? item : tracks[0]} />
              <strong>{item.title}</strong>
            </button>
            {tracks.length > 0 && (
              <Icon
                label={'播放歌单 ' + item.title}
                className="tile-play"
                onClick={() => player.play(tracks[0], tracks)}
              >
                <Play fill="currentColor" />
              </Icon>
            )}
          </div>
        )
      })}
    </div>
  )
}
export function Empty({ title, desc, children }) {
  return (
    <div className="empty">
      <Music2 />
      <strong>{title}</strong>
      {desc && <p>{desc}</p>}
      {children}
    </div>
  )
}
export function Tabs({ names, value, onChange }) {
  return (
    <div className="tabs">
      {names.map((name) => (
        <button key={name} aria-pressed={value === name} onClick={() => onChange(name)}>
          {name}
        </button>
      ))}
    </div>
  )
}
