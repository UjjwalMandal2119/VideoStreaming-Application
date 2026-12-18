import { History, RotateCcw, Trash2 } from 'lucide-react'
import { detectVideoType } from '../utils/detectVideoType'

export function readHistory() {
  try {
    const entries = JSON.parse(localStorage.getItem('recent'))
    return entries.filter(item => typeof item?.url === 'string' &&
      detectVideoType(item.url).history === item.url && Number.isFinite(item.time)).slice(0,10)
  } catch { return [] }
}

export default function RecentVideos({ enabled, toggle, items, save, play }) {
  return <section>
    <div className="row">
      <h2><History/>Recent videos</h2>
      <label><input type="checkbox" checked={enabled} onChange={toggle}/> Save history</label>
      {!!items.length && <button onClick={() => save([])}>Clear all</button>}
    </div>
    <p>{enabled ? 'Only standard YouTube and Vimeo links are saved on this device.' :
      'History is off. Enable it to remember up to 10 videos on this device.'}</p>
    {items.map(({ url, time }) => <article className="row" key={url}>
      <a href={url} target="_blank" rel="noreferrer">{url}</a>
      {detectVideoType(url).type}
      <time>{new Date(time).toLocaleString()}</time>
      <button onClick={() => play(url)}><RotateCcw/> Replay</button>
      <button aria-label={'Remove ' + url} onClick={() => save(items.filter(item => item.url !== url))}><Trash2/></button>
    </article>)}
  </section>
}
