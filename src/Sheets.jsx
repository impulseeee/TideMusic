import { useRef, useEffect, useState } from 'react'
import {
  X,
  Check,
  Plus,
  ListMusic,
  ListPlus,
  ListEnd,
  Timer,
  Gauge,
  Trash2,
  Heart,
  Info,
  ChevronRight,
  AudioLines,
  Music2,
  FolderMinus,
} from 'lucide-react'
import { Icon, Cover, LinkOut } from './parts'
import { catalogue, useApp, time, source } from './library'
import { modes } from './usePlayer'

function Action({ icon: Symbol, title, detail, onClick, danger, selected }) {
  return (
    <button className={'action ' + (danger ? 'danger' : '')} onClick={onClick}>
      {Symbol && <Symbol />}
      <span>{title}</span>
      {detail && <small>{detail}</small>}
      {selected && <Check className="green" />}
    </button>
  )
}
function More({ song: t }) {
  const { likes, like, player: p, route, lists, setLists, open, close, notify } = useApp()
  const list = route.page === 'list' && lists.find((l) => l.id === route.arg && l.ids.includes(t.id))
  const liked = likes.includes(t.id)
  return (
    <>
      <div className="summary">
        <Cover song={t} />
        <div className="titles">
          <strong>{t.title}</strong>
          <small>{t.artist}</small>
        </div>
        {t.link && <LinkOut song={t} />}
      </div>
      {p.current.id !== t.id && !t.preview && (
        <>
          <Action
            icon={ListEnd}
            title="下一首播放"
            onClick={() => {
              p.insert(t, true)
              close()
            }}
          />
          <Action
            icon={ListPlus}
            title="加入播放列表"
            onClick={() => {
              p.insert(t)
              close()
            }}
          />
        </>
      )}
      <Action
        icon={Heart}
        title={liked ? '取消喜欢' : '我喜欢'}
        onClick={() => {
          like(t)
          close()
        }}
      />
      <Action icon={ListMusic} title="添加到歌单" onClick={() => open('add', t)} />
      <Action icon={Info} title="歌曲信息" onClick={() => open('info', t)} />
      {list && (
        <Action
          icon={FolderMinus}
          title="从歌单移除"
          onClick={() => {
            setLists(
              lists.map((l) =>
                l.id === list.id ? { ...l, ids: l.ids.filter((id) => id !== t.id) } : l,
              ),
            )
            notify('已从歌单移除')
          }}
        />
      )}
      {t.source === 'local' && (
        <Action danger icon={Trash2} title="删除本地副本" onClick={() => open('delete-file', t)} />
      )}
    </>
  )
}
function InfoPanel({ song: t }) {
  const rows = [
    ['歌曲', t.title],
    ['歌手', t.artist],
    ['专辑', t.album],
    ['时长', time(t.duration)],
    ['来源', source(t)],
    ['流派', t.genre],
    ['文件名', t.fileName],
    ['音频格式', t.format],
    ['大小', t.size ? (t.size / 1048576).toFixed(2) + ' MB' : null],
  ]
  return (
    <div className="info">
      <Cover song={t} />
      <dl>
        {rows.map(([key, v]) =>
          v ? (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{v}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {t.link && <LinkOut song={t} />}{' '}
      {t.license ? (
        <a className="license" href={t.license} target="_blank" rel="noopener noreferrer">
          查看使用许可
        </a>
      ) : (
        <p>{t.credit}</p>
      )}
    </div>
  )
}
function ListForm({ item, rename }) {
  const { lists, setLists, remember, notify, go } = useApp()
  const [name, setName] = useState(rename ? item.title : '')
  const [err, setErr] = useState('')
  function submit(e) {
    e.preventDefault()
    const title = name.trim()
    if (!title) return setErr('请输入歌单名称')
    if (lists.some((l) => l.title === title && l.id !== item?.id)) return setErr('这个名称已经用过了')
    if (rename) {
      setLists(lists.map((l) => (l.id === item.id ? { ...l, title } : l)))
      notify('已重命名')
    } else {
      const newList = { id: 'my' + Date.now(), title, ids: item ? [item.id] : [] }
      if (item) remember([item])
      setLists((l) => [newList, ...l])
      notify(item ? '已添加到「' + title + '」' : '歌单已创建')
      if (!item) go('list', newList.id)
    }
  }
  return (
    <form className="list-form" onSubmit={submit}>
      <input
        aria-label="歌单名称"
        placeholder="输入歌单名称"
        value={name}
        autoFocus
        maxLength={30}
        onChange={(e) => {
          setName(e.target.value)
          setErr('')
        }}
      />
      {err && <p className="danger">{err}</p>}
      <button className="primary" type="submit">
        {rename ? '保存' : '创建歌单'}
      </button>
    </form>
  )
}
function SelectList({ song: t }) {
  const { lists, setLists, open, remember, notify } = useApp()
  function add(list) {
    if (list.ids.includes(t.id)) return notify('这首歌已在歌单中')
    remember([t])
    setLists(lists.map((l) => (l.id === list.id ? { ...l, ids: [t.id, ...l.ids] } : l)))
    notify('已添加到「' + list.title + '」')
  }
  return (
    <>
      <Action icon={Plus} title="新建歌单" onClick={() => open('create', t)} />
      {lists.map((l) => (
        <Action
          key={l.id}
          icon={ListMusic}
          title={l.title}
          selected={l.ids.includes(t.id)}
          detail={l.ids.length + ' 首'}
          onClick={() => add(l)}
        />
      ))}
    </>
  )
}
function ChooseSongs({ list }) {
  const { local, lookup, likes, history, lists, setLists, notify } = useApp()
  const [selected, setSelected] = useState([])
  const items = Array.from(
    new Map(
      [...local, ...lookup(likes), ...lookup(history), ...catalogue].map((t) => [t.id, t]),
    ).values(),
  ).filter((t) => !list.ids.includes(t.id))
  return (
    <>
      {items.map((t) => (
        <Action
          key={t.id}
          icon={Music2}
          title={t.title}
          detail={t.artist}
          selected={selected.includes(t.id)}
          onClick={() => {
            setSelected((s) => (s.includes(t.id) ? s.filter((id) => id !== t.id) : [...s, t.id]))
          }}
        />
      ))}
      {!items.length ? (
        <p>曲库中的所有歌曲都已添加</p>
      ) : (
        <div className="sticky-submit">
          <button
            className="primary"
            disabled={!selected.length}
            onClick={() => {
              setLists(
                lists.map((l) => (l.id === list.id ? { ...l, ids: [...l.ids, ...selected] } : l)),
              )
              notify('已添加 ' + selected.length + ' 首')
            }}
          >
            添加 {selected.length} 首
          </button>
        </div>
      )}
    </>
  )
}
function Queue() {
  const { player: p, open, close } = useApp()
  return (
    <>
      <div className="queue-tools">
        <button onClick={() => open('mode')}>
          {modes[p.mode]}
          <ChevronRight />
        </button>
        {p.queue.length > 1 && (
          <button
            onClick={() => {
              p.clearOthers()
            }}
          >
            清除其他歌曲
          </button>
        )}
      </div>
      {p.queue.map((t) => (
        <div key={t.id} className={'q-song ' + (t.id === p.current.id ? 'green' : '')}>
          <button
            onClick={() => {
              if (t.id === p.current.id) p.toggle()
              else p.play(t)
              close()
            }}
          >
            {t.id === p.current.id && <AudioLines />}
            <span>{t.title}</span>
            <small>{t.artist}</small>
          </button>
          {p.queue.length > 1 && (
            <Icon label={'移除 ' + t.title} onClick={() => p.remove(t.id)}>
              <X />
            </Icon>
          )}
        </div>
      ))}
    </>
  )
}
function Options({ name }) {
  const { player: p, close } = useApp()
  const options =
    name === 'timer'
      ? [5, 10, 15, 30, 45, 60, 'end', 0]
      : name === 'rate'
        ? [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
        : Object.keys(modes)
  return options.map((o) => {
    const title =
      name === 'timer'
        ? o === 'end'
          ? '播完本首后暂停'
          : o
            ? o + ' 分钟'
            : '关闭定时'
        : name === 'rate'
          ? o + '×'
          : modes[o]
    const current =
      name === 'timer'
        ? p.sleep === 'end'
          ? 'end'
          : p.sleep
            ? Math.ceil((p.sleep - Date.now()) / 60000)
            : 0
        : name === 'rate'
          ? p.rate
          : p.mode
    return (
      <Action
        key={o}
        title={title}
        selected={o === current}
        onClick={() => {
          if (name === 'timer') p.timer(o)
          else if (name === 'rate') p.setRate(o)
          else p.changeMode(o)
          close()
        }}
      />
    )
  })
}
function Settings() {
  const { open, player: p, local } = useApp()
  return (
    <>
      <Action title="播放模式" icon={ListMusic} detail={modes[p.mode]} onClick={() => open('mode')} />
      <Action title="播放速度" icon={Gauge} detail={p.rate + '×'} onClick={() => open('rate')} />
      <Action
        title="定时关闭"
        icon={Timer}
        detail={
          p.sleep
            ? p.sleep === 'end'
              ? '播完本首'
              : Math.ceil((p.sleep - Date.now()) / 60000) + ' 分钟后'
            : '未开启'
        }
        onClick={() => open('timer')}
      />
      <div className="settings-info">
        <h3>本地音乐 · {local.length} 首</h3>
        <p>
          已使用 {(local.reduce((sum, t) => sum + t.size, 0) / 1048576).toFixed(1)}{' '}
          MB。音频和歌单只保存在本浏览器中，请保留原始文件。
        </p>
        <h3>添加到手机主屏幕</h3>
        <p>
          在 Safari 的分享菜单中选择「添加到主屏幕」，或在 Chrome
          菜单中选择「安装应用」。建议安装后再导入歌曲。
        </p>
        <h3>关于潮汐音乐</h3>
        <p>
          内置 12 首程序创作的器乐曲，使用虚拟艺名。乐器采样来自 Alexander Holm 和 Nicholaus P.
          Brosowsky，遵循 CC BY 3.0 许可。
        </p>
        <p>提交搜索词时会查询 iTunes 和 Internet Archive。在线曲目以实际授权和地区可用性为准。</p>
        {import.meta.env.MODE === 'delivery' && (
          <a className="download" download="TideMusic.zip" href="./TideMusic.zip">
            下载播放器源码与设计稿
          </a>
        )}
      </div>
    </>
  )
}
function Confirm({ name, item }) {
  const { removeFile, setHistory, setLists, notify, go, close } = useApp()
  const ask = {
    'delete-list': '删除歌单「' + item?.title + '」？歌曲文件将保留。',
    'delete-file': '从本浏览器移除「' + item?.title + '」及其歌单记录？不会删除手机中的原文件。',
    clear: '确定清空最近播放记录？',
  }
  async function confirm() {
    if (name === 'delete-file') return removeFile(item)
    if (name === 'delete-list') {
      setLists((arr) => arr.filter((l) => l.id !== item.id))
      go('mine')
      notify('歌单已删除')
    } else {
      setHistory([])
      notify('已清空最近播放')
    }
  }
  return (
    <>
      <p className="question">{ask[name]}</p>
      <div className="confirm">
        <button className="outline" onClick={close}>
          取消
        </button>
        <button className="primary red" onClick={confirm}>
          {name === 'clear' ? '清空' : '删除'}
        </button>
      </div>
    </>
  )
}
export function Sheet() {
  const {
    sheet: { name, item },
    close,
    player,
  } = useApp()
  const dialog = useRef()
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  const title = {
    timer: '定时关闭',
    mode: '播放模式',
    rate: '播放速度',
    queue: '播放列表 · ' + player.queue.length,
    more: '歌曲操作',
    create: '新建歌单',
    rename: '重命名歌单',
    add: '添加到歌单',
    select: '添加歌曲',
    info: '歌曲信息',
    settings: '设置',
    'delete-file': '删除本地副本',
    'delete-list': '删除歌单',
    clear: '清空记录',
    report: '导入结果',
  }[name]
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="sheet">
        <div className="sheet-top">
          <h2>{title}</h2>
          <Icon label="关闭" onClick={close}>
            <X />
          </Icon>
        </div>
        <div className="sheet-content">
          {name === 'more' && <More song={item} />}
          {name === 'queue' && <Queue />}
          {name === 'settings' && <Settings />}
          {['rate', 'mode', 'timer'].includes(name) && <Options name={name} />}
          {['create', 'rename'].includes(name) && <ListForm item={item} rename={name === 'rename'} />}
          {name === 'info' && <InfoPanel song={item} />}
          {name === 'add' && <SelectList song={item} />}
          {name === 'select' && <ChooseSongs list={item} />}
          {['delete-file', 'delete-list', 'clear'].includes(name) && (
            <Confirm name={name} item={item} />
          )}
          {name === 'report' && (
            <div className="report">
              <p>{item.summary}</p>
              <p>以下文件未导入，请检查格式、存储空间或歌词文件名。</p>
              {item.failed.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
