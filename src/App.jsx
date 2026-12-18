import { useState } from 'react'
import { Film, HardDrive, Radio, Youtube, Video, Tv, Layers } from 'lucide-react'
import Header from './components/Header'
import UrlInput from './components/UrlInput'
import VideoPlayer from './components/VideoPlayer'
import RecentVideos, { readHistory } from './components/RecentVideos'
import { detectVideoType } from './utils/detectVideoType'

const formats = { YouTube:Youtube, Vimeo:Video, MP4:Film, WebM:Tv, HLS:Radio, DASH:Layers, 'Google Drive':HardDrive }
function preference(key) {
  try { return localStorage.getItem(key) === 'true' }
  catch { return false }
}

export default function App() {
  const [light, setLight] = useState(() => preference('light'))
  const [enabled, setEnabled] = useState(() => preference('history'))
  const [items, setItems] = useState(() => enabled ? readHistory() : [])
  const [warning, setWarning] = useState('')
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [source, setSource] = useState(null)
  const [session, setSession] = useState(0)

  function store(key, data) {
    try { localStorage.setItem(key, JSON.stringify(data)) }
    catch { setWarning('Local storage unavailable. Changes may not persist.') }
  }
  function save(entries) {
    setItems(entries)
    store('recent', entries)
  }
  function change(text) {
    setValue(text)
    setError('')
  }
  function play(url) {
    change(url)
    const next = detectVideoType(url)
    if (next.error) return setError(next.error)
    setSource(next)
    setSession(n => n + 1)
    if (enabled && next.history) {
      save([{url:next.history, time:Date.now()}, ...items.filter(i => i.url !== next.history)].slice(0,10))
    }
    document.querySelector('.screen').scrollIntoView({block:'nearest'})
  }

  return <div className={light ? 'app light' : 'app'}>
    <Header light={light} toggle={() => { setLight(!light); store('light', !light) }}/>
    <main>
      <h1>Paste. Play. <span>Stream.</span></h1>
      <p>Your universal online video player. Paste a supported video link and start watching instantly.</p>
      <UrlInput value={value} change={change} submit={play} error={error}/>
      <VideoPlayer key={session} source={source} retry={() => play(source.url)}/>
      <div className="sources">Supports
        {Object.entries(formats).map(([name, Icon]) => <span key={name}><Icon/>{name}</span>)}
      </div>
      <RecentVideos enabled={enabled} items={items} save={save} play={play} toggle={() => {
        if (enabled) save([])
        store('history', !enabled)
        setEnabled(!enabled)
      }}/>
      {warning && <p role="alert">{warning}</p>}
    </main>
    <footer>StreamHub — Simple. Fast. Universal.
      <p>StreamHub does not host videos. Playback depends on source availability and permissions.</p>
    </footer>
  </div>
}
