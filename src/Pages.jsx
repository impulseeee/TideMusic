import { useState, useEffect } from 'react'
import { Upload, Trash2, Pencil, LoaderCircle, Search, ListPlus } from 'lucide-react'
import { catalogue, playlists, useApp } from './library'
import { TrackList, Tiles, Tabs, PlayAll, Empty, Icon, Cover } from './parts'
import { searchOnline } from './online'

const matches = (t, q) =>
  [t.title, t.album, t.artist, t.genre, t.fileName]
    .filter(Boolean)
    .some((s) => s.toLowerCase().includes(q.trim().toLowerCase()))
export function SearchResults() {
  const {
    route: { arg: term },
    local,
    search,
  } = useApp()
  const [tab, select] = useState('全部')
  const [results, update] = useState({ tracks: [], errors: [] })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  useEffect(() => {
    const controller = new AbortController()
    searchOnline(term, controller.signal, page === 1 ? update : undefined, page).then((result) => {
      if (!controller.signal.aborted) {
        update((prev) =>
          page === 1
            ? result
            : {
                ...result,
                tracks: Array.from(
                  new Map([...prev.tracks, ...result.tracks].map((t) => [t.id, t])).values(),
                ),
              },
        )
        setLoading(false)
      }
    })
    return () => controller.abort()
  }, [term, page])
  const list = [...local, ...catalogue].filter((t) => matches(t, term)).concat(results.tracks)
  const shown = list.filter(
    (t) =>
      tab === '全部' ||
      (tab === '全曲' && !t.preview) ||
      (tab === '试听' && t.preview) ||
      (tab === '本地' && t.source === 'local'),
  )
  const more = results.hasMore || {}
  const canLoad =
    (more.itunes && ['全部', '试听'].includes(tab)) || (more.archive && ['全部', '全曲'].includes(tab))
  return (
    <div className="page results">
      <h2>“{term}” 的搜索结果</h2>
      <Tabs names={['全部', '全曲', '试听', '本地']} value={tab} onChange={select} />
      <div className="hint">
        {loading && page === 1 && (
          <span>
            <LoaderCircle className="spin" /> 正在搜索在线曲库
          </span>
        )}
        {results.errors.length > 0 && (
          <span>
            {results.errors.join('，')}
            <button onClick={() => search(term)}>重试</button>
          </span>
        )}
        {shown.some((t) => t.preview) && (
          <p>试听由 iTunes 提供 · Provided courtesy of iTunes。点击 Apple Music 查看完整版。</p>
        )}
        {shown.some((t) => t.source === 'archive') && (
          <p>开放授权全曲来自 Internet Archive，许可详情见歌曲信息。</p>
        )}
      </div>
      {shown.length > 0 ? (
        <TrackList tracks={shown} />
      ) : (
        !loading && <Empty title="没有找到匹配的歌曲" desc="可以试试其他歌名、歌手或专辑" />
      )}
      {canLoad && (
        <div className="load-more">
          <button
            disabled={loading}
            className="outline"
            onClick={() => {
              setLoading(true)
              setPage(page + 1)
            }}
          >
            {loading ? (
              <>
                <LoaderCircle className="spin" />
                正在加载
              </>
            ) : (
              '加载更多'
            )}
          </button>
        </div>
      )}
    </div>
  )
}
export function Charts() {
  const { counts, lookup, go } = useApp()
  const [tab, select] = useState('潮汐精选榜')
  const personal = tab === '我的常听榜'
  const tracks = personal
    ? lookup(Object.keys(counts).sort((a, b) => counts[b] - counts[a]))
    : lookup([1, 4, 2, 10, 3, 9, 7, 6, 11, 12, 5, 8].map((n) => 's' + n))
  return (
    <div className="page">
      <h2>排行榜</h2>
      <Tabs names={['潮汐精选榜', '我的常听榜']} value={tab} onChange={select} />
      <div className="toolbar">
        <PlayAll tracks={tracks} />
        <small>{personal ? '按本机播放次数排序' : '编辑精选 · 原创器乐曲'}</small>
      </div>
      <TrackList tracks={tracks} rank counts={personal ? counts : null} />
      {!tracks.length && (
        <Empty title="还没有听过歌曲">
          <button className="primary" onClick={() => go('home')}>
            发现音乐
          </button>
        </Empty>
      )}
    </div>
  )
}
export function Explore() {
  const [tab, select] = useState('全部')
  const types = { 放松: [0, 1, 3, 4, 6, 9], 旅行: [0, 2, 5, 8, 10], 夜晚: [1, 4, 7, 9, 11] }
  return (
    <section className="page">
      <h2>歌单广场</h2>
      <Tabs names={['全部', ...Object.keys(types)]} value={tab} onChange={select} />
      <Tiles items={tab === '全部' ? playlists : types[tab].map((i) => playlists[i])} />
    </section>
  )
}

export function Collection() {
  const {
    route: { page, arg },
    pick,
    likes,
    local,
    history,
    lists,
    lookup,
    open,
    go,
  } = useApp()
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('latest')
  const userList = lists.find((l) => l.id === arg)
  const list = userList || playlists.find((l) => l.id === arg)
  const titles = { local: '本地音乐', recent: '最近播放', likes: '我喜欢', list: list?.title }
  if (!titles[page])
    return (
      <Empty title="这个歌单已被删除">
        <button className="primary" onClick={() => go('mine')}>
          我的音乐
        </button>
      </Empty>
    )
  let tracks =
    page === 'local'
      ? [...local]
      : lookup(page === 'recent' ? history : page === 'likes' ? likes : list.ids)
  const original = tracks.length
  if (filter) tracks = tracks.filter((t) => matches(t, filter))
  if (sort !== 'latest') tracks.sort((a, b) => a[sort].localeCompare(b[sort], 'zh'))
  const empty = {
    likes: '点击歌曲旁的爱心，收藏喜欢的音乐',
    recent: '听过的歌曲会出现在这里',
    local: '导入手机或电脑上的音频文件',
    list: '在歌曲的更多菜单中选择「添加到歌单」',
  }
  return (
    <section className="page collection">
      <div className="collection-head">
        {list && <Cover song={list.cover ? list : tracks[0]} />}
        <div>
          <h2>{titles[page]}</h2>
          <small>共 {original} 首</small>
          <div className="toolbar">
            <PlayAll tracks={tracks} />
            {page === 'local' && (
              <button className={original ? 'outline' : 'primary'} onClick={pick}>
                <Upload />
                导入音乐
              </button>
            )}
            {userList && (
              <>
                <Icon label="添加歌曲" className="circle" onClick={() => open('select', userList)}>
                  <ListPlus />
                </Icon>
                <Icon label="重命名歌单" className="circle" onClick={() => open('rename', userList)}>
                  <Pencil />
                </Icon>
                <Icon label="删除歌单" className="circle" onClick={() => open('delete-list', userList)}>
                  <Trash2 />
                </Icon>
              </>
            )}
            {page === 'recent' && !!original && (
              <button className="outline" onClick={() => open('clear')}>
                <Trash2 />
                清空记录
              </button>
            )}
          </div>
        </div>
      </div>
      {page === 'local' && (
        <div className="hint">
          <p>支持 MP3、FLAC、M4A、WAV 等格式，可同时选择同名 LRC 歌词。具体格式取决于浏览器。</p>
          <p>文件只保存在这台设备的当前浏览器中。清除网站数据会移除导入的副本。</p>
        </div>
      )}
      {!!original && (
        <div className="tools">
          <label>
            <Search />
            <input
              type="search"
              aria-label="在列表中搜索"
              placeholder="在列表中搜索"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <select aria-label="排序方式" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="latest">默认排序</option>
            <option value="title">按歌名</option>
            <option value="artist">按歌手</option>
          </select>
        </div>
      )}
      <TrackList tracks={tracks} />
      {!tracks.length &&
        (original ? (
          <Empty title="没有匹配的歌曲" />
        ) : (
          <Empty title="暂无歌曲" desc={empty[page]}>
            {page !== 'local' && (
              <button className="outline" onClick={() => go('home')}>
                发现音乐
              </button>
            )}
          </Empty>
        ))}
    </section>
  )
}
