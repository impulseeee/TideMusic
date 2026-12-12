import tracks from './catalog.json'
import { useState, useEffect, createContext, useContext } from 'react'

export const Context = createContext(null)
export const useApp = () => useContext(Context)
export const art = (name) => './art/' + name + '.webp'
export const catalogue = tracks.map((t) => ({ ...t, cover: art(t.id) }))
const ids = (numbers) => numbers.map((n) => 's' + n)
export const playlists = [
  ['落日漫游', [3, 1, 4, 5, 10, 9]],
  ['深夜 Lo-fi', [2, 8, 11, 6, 7]],
  ['晴天列车', [10, 5, 1, 4, 9]],
  ['慵懒爵士', [8, 5, 2, 7, 3]],
  ['星月入梦', [12, 11, 7, 9, 3]],
  ['摇滚现场', [4, 10, 6, 1]],
  ['海上钢琴', [7, 3, 12, 9], 's16'],
  ['梦境漂流', [11, 6, 9, 12, 2], 's11'],
  ['夏日气泡', [5, 10, 4, 1], 's5'],
  ['雨天独白', [7, 2, 8, 3], 's7'],
  ['公路旅行', [4, 1, 10, 5, 6], 's4'],
  ['星际漫游', [6, 11, 2, 8, 12], 's6'],
].map(([title, tracks, cover], i) => ({
  id: 'p' + (i + 1),
  title,
  ids: ids(tracks),
  cover: art(cover || 'p' + (i + 1)),
}))
export const initialLists = [
  { id: 'commute', title: '通勤路上', ids: ids([4, 10, 5, 1]) },
  { id: 'night', title: '睡前放松', ids: ids([12, 7, 11, 3]) },
]
export const slides = [
  ['夏日海岸线', '吹着海风，听一场蓝色的梦', [1, 5, 4, 9, 10, 3]],
  ['城市夜未眠', '把晚安，写进霓虹闪烁的夜', [2, 8, 11, 6, 7]],
  ['驶向日落', '沿着晚霞，去看一场日落', [3, 10, 9, 7, 12]],
].map(([title, desc, tracks], i) => ({ title, desc, ids: ids(tracks), image: art('banner' + (i + 1)) }))

export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('tide:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function save(key, v) {
  try {
    localStorage.setItem('tide:' + key, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}
export function useSaved(key, initial) {
  const [v, set] = useState(() => read(key, initial))
  useEffect(() => save(key, v), [key, v])
  return [v, set]
}
export function time(seconds) {
  const s = Math.floor(Math.max(0, seconds || 0))
  return [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export const isRemote = (t) => t.source === 'itunes' || t.source === 'archive'
export const source = (t) =>
  ({ builtin: '潮汐原创', local: '本地音乐', itunes: 'iTunes 试听', archive: 'Internet Archive' })[
    t.source
  ]
export const coverFallback = art('s15')
