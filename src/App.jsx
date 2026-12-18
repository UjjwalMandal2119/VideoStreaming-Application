import { useState } from 'react'
import { Film, HardDrive, Radio, Youtube, Video, Tv, Layers } from 'lucide-react'
import Header from './components/Header'
import UrlInput from './components/UrlInput'
import VideoPlayer from './components/VideoPlayer'
import RecentVideos, { readHistory } from './components/RecentVideos'
import { detectVideoType, modes } from './utils/detectVideoType'

const samples = {
  MP4:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  WebM:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm',
  HLS:'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  DASH:'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd',
  YouTube:'https://www.youtube.com/watch?v=M7lc1UVf-VE',
  Vimeo:'https://vimeo.com/76979871'
}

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
  const [mode, setMode] = useState('auto')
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
  }
  function play(url, selected = 'auto') {
    change(url)
    setMode(selected)
    const next = detectVideoType(url,selected)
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
      <UrlInput value={value} change={change} submit={url => play(url,mode)}/>
      <label className="mode">Player type
        <select id="mode" value={mode} onChange={e => setMode(e.target.value)}>
          {Object.entries(modes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <VideoPlayer key={session} source={source} retry={() => play(source.url,mode)}/>
      <div className="sources">Supports
        {Object.entries(formats).map(([name, Icon]) => <span key={name}><Icon/>{name}</span>)}
      </div>
      <details><summary>Test Videos</summary>
        <div className="actions">{Object.entries(samples).map(([name,url]) =>
          <button key={name} onClick={() => play(url)}>{name} · Load Test Video</button>)}</div>
        <p>Google Drive sample unavailable. Use a file you have permission to preview.</p>
      </details>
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
