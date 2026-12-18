import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, Play, Radio, RotateCcw, MonitorPlay } from 'lucide-react'

import { embedPlayer } from '../utils/embedPlayer'
import { mediaPlayer } from '../utils/mediaPlayer'

function Empty() {
  return <div className="overlay empty">
    <svg className="wave" viewBox="0 0 900 506" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => {
        const y = 188 + i * 2
        return <path key={i} fill="none" stroke={i < 18 ? '#8458ff' : '#655aff'} opacity=".32"
          d={`M-10 ${y} C150 ${40+i*10} 240 ${415-i*7} 450 222 S750 ${55+i*10} 920 ${265-i*3}`}/>
      })}
    </svg>
    <div className="disc"><Play fill="white"/></div>
    <span>Enter a video URL to start streaming.</span>
  </div>
}

const links = { youtube:'Watch on YouTube', vimeo:'Open on Vimeo', 'google-drive':'Open in Google Drive' }
const busy = ['Validating','Loading','Buffering']

export default function VideoPlayer({ source, retry }) {
  const host = useRef(null)
  const [status,setStatus] = useState(source ? 'Validating' : 'Idle')
  const [details,setDetails] = useState({})
  const [error,setError] = useState(null)
  const [menus,setMenus] = useState({})
  const [notice,setNotice] = useState('')
  const [copy,setCopy] = useState('')
  const iframe = source?.capabilities.iframe

  useEffect(() => {
    if (!source) return
    if (source.error) {
      setStatus(source.provider === 'unsupported' ? 'Unsupported' : 'Error')
      setError({code:source.provider,message:source.error})
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    let timer
    let current
    function fail(code,message) {
      if (signal.aborted) return
      clearTimeout(timer)
      setStatus(code === 'UNSUPPORTED' ? 'Unsupported' : 'Error')
      setError({code,message})
      setNotice('')
      setMenus({})
      controller.abort()
    }
    function state(label) {
      if (signal.aborted || current === label) return
      current = label
      clearTimeout(timer)
      if (busy.includes(label)) timer = setTimeout(() => fail('TIMEOUT','Playback timed out. Check your connection or try another player type.'),25000)
      if (label === 'Playing') setNotice('')
      setStatus(label)
    }
    function info(data) {
      if (!signal.aborted) setDetails(prev => ({...prev,...data}))
    }
    function tracks(name,list,select) {
      if (!signal.aborted) setMenus(prev => ({...prev,[name]:{list,select}}))
    }
    function blocked() {
      if (signal.aborted) return
      state('Ready')
      setNotice('Autoplay was blocked. Press play in the player.')
    }
    const start = iframe ? embedPlayer : mediaPlayer
    state(source.provider === 'unknown' ? 'Validating' : 'Loading')
    start(host.current, source, {signal,state,info,fail,blocked,tracks})
      .catch(() => fail('INIT','Player initialization failed. Check connectivity and browser permissions.'))
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [source,iframe])

  const diagnostics = {
    Provider:source?.provider || 'None',
    Engine:iframe ? source.type + (source.provider === 'google-drive' ? ' preview' : ' API') : details.engine || 'Pending',
    Status:status,
    Browser:window.MediaSource || window.ManagedMediaSource ? 'Media Source available' : 'Native video and embeds only',
    Resolution:details.resolution || 'Unknown',
    Duration:Number.isFinite(details.duration) ? Math.round(details.duration)+' seconds' : 'Unknown',
    Live:details.live == null ? 'Unknown' : details.live ? 'Yes' : 'No',
    Buffering:status === 'Buffering' ? 'Yes' : 'No',
    Code:error?.code || 'None',
    Message:error?.message || notice || 'None'
  }
  async function copyDetails() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(diagnostics,null,2))
      setCopy('Copied')
    } catch { setCopy('Select the details below to copy manually.') }
  }
  return <>
    <div className="screen">
      {!source ? <Empty/> : iframe ? <div ref={host}/> :
        <video ref={host} controls playsInline preload="metadata"/>}
      {error ? <div className="overlay" role="alert">{error.message}
        {!source.error && <button className="primary" onClick={retry}><RotateCcw/> Retry Playback</button>}</div>
        : busy.includes(status) && <div className="overlay busy"><LoaderCircle/>{status}…</div>}
    </div>
    <div className="bar">
      <span><MonitorPlay/>{source?.type || 'No source'}</span>
      {details.live && <span><Radio/> LIVE</span>}
      {Object.entries(menus).map(([name,{list,select}]) => list.length > 1 &&
        <select key={name} aria-label={name} onChange={e => select(Number(e.target.value))}>
          {name === 'Quality' && <option value="-1">Auto</option>}
          {list.map((item,i) => <option key={i} value={i}>{name === 'Audio' ? item.name || item.lang || 'Audio '+(i+1)
            : (item.height ? item.height+'p' : 'Track '+(i+1))+' · '+Math.round((item.bitrate || item.bandwidth || 0)/1000)+' kbps'}</option>)}
        </select>)}
      <span role="status"><i className={status === 'Playing' ? 'on' : ''}/>{status}</span>
    </div>
    {notice && <p>{notice}</p>}
    {source?.provider === 'google-drive' && <p>Drive controls previews. Missing files, unsupported formats or sign-in requirements can prevent playback.</p>}
    <div className="actions">
      {error && <>
        <button onClick={() => document.querySelector('.entry input').select()}>Change Video URL</button>
        <button onClick={() => document.getElementById('mode').focus()}>Select Player Type</button>
        <button onClick={copyDetails}>Copy Error Details</button>{copy}
      </>}
      {(iframe || error) && source?.playbackUrl && <a href={source.original || source.url} target="_blank" rel="noreferrer">
        {links[source.provider] || 'Open Original Source'}</a>}
    </div>
    <details><summary>Playback diagnostics</summary>
      <dl>{Object.entries(diagnostics).map(([key,val]) => <div key={key}><dt>{key}</dt><dd>{val}</dd></div>)}</dl>
    </details>
  </>
}
