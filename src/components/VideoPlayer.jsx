import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, Play, Radio, RotateCcw, MonitorPlay } from 'lucide-react'

const unavailable = 'Cannot play this link. Check the format, permissions, link expiry and cross-origin access (CORS).'
const network = 'Stream interrupted. Check your connection and source availability.'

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

export default function VideoPlayer({ source, retry }) {
  const video = useRef(null)
  const selectQuality = useRef(null)
  const [levels, setLevels] = useState([])
  const [live, setLive] = useState(source?.live)
  const [status, setStatus] = useState(source ? 'Loading' : 'Ready')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!source || source.embed) return
    const el = video.current
    let disposed = false
    let destroy
    const fail = message => { if (!disposed) setError(message) }
    function play() {
      if (disposed) return
      el.play().catch(e => {
        if (disposed || e.name === 'AbortError') return
        if (e.name === 'NotAllowedError') setStatus('Press play')
        else fail(unavailable)
      })
    }
    async function start() {
      const { type, url } = source
      if (type === 'HLS') {
        const { default: Hls } = await import('hls.js')
        if (disposed) return
        if (!Hls.isSupported()) {
          if (!el.canPlayType('application/vnd.apple.mpegurl')) return fail('This browser cannot play HLS streams.')
          el.src = url
          return play()
        }
        const hls = new Hls()
        destroy = () => hls.destroy()
        hls.on(Hls.Events.ERROR, (_, info) => {
          if (info.fatal) fail(info.response?.code === 404 ? 'Stream resource not found.' : unavailable)
        })
        hls.on(Hls.Events.LEVEL_LOADED, (_, data) => setLive(data.details.live))
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setLevels(hls.levels)
          selectQuality.current = index => { hls.currentLevel = index }
          play()
        })
        hls.attachMedia(el)
        hls.loadSource(url)
      } else if (type === 'DASH') {
        if (!window.MediaSource && !window.ManagedMediaSource) return fail('DASH requires browser Media Source support.')
        const { MediaPlayer } = await import('dashjs')
        if (disposed) return
        const player = MediaPlayer().create()
        destroy = () => player.destroy()
        player.updateSettings({ debug: { logLevel:0 } })
        player.on(MediaPlayer.events.ERROR, () => fail(unavailable))
        player.on(MediaPlayer.events.STREAM_INITIALIZED, () => {
          if (disposed) return
          setLive(player.isDynamic())
          setLevels(player.getRepresentationsByType('video'))
          selectQuality.current = index => {
            player.updateSettings({ streaming:{ abr:{ autoSwitchBitrate:{ video:index < 0 } } } })
            if (index >= 0) player.setRepresentationForTypeByIndex('video', index)
          }
        })
        player.initialize(el, url, false)
        play()
      } else {
        el.src = url
        play()
      }
    }
    start().catch(() => fail('Could not initialize playback. Check your connection and browser support.'))
    return () => {
      disposed = true
      destroy?.()
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
  }, [source])

  const busy = ['Loading','Buffering'].includes(status)
  return <>
    <div className="screen">
      {!source ? <Empty/> : source.embed ?
        <iframe title={source.type + ' player'} src={source.embed} allowFullScreen
          allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setStatus('Embedded')} onError={() => setError('Preview unavailable. Check embedding permissions.')}/> :
        <video ref={video} controls playsInline
          onPlaying={() => setStatus('Playing')} onPause={() => setStatus('Paused')}
          onWaiting={() => setStatus('Buffering')} onEnded={() => setStatus('Ended')}
          onCanPlay={e => { if (e.currentTarget.paused) setStatus('Press play') }}
          onDurationChange={e => { if (e.currentTarget.duration === Infinity) setLive(true) }}
          onError={e => setError(e.currentTarget.error?.code === 2 ? network : unavailable)}/>}
      {error ? <div className="overlay" role="alert">{error}
        <button className="primary" onClick={retry}><RotateCcw/> Retry</button></div>
        : busy && <div className="overlay busy"><LoaderCircle/>{status}…</div>}
    </div>
    <div className="bar">
      <span><MonitorPlay/>{source?.type || 'No source'}</span>
      {live && <span><Radio/> LIVE</span>}
      {levels.length > 1 && <select aria-label="Quality" onChange={e => selectQuality.current(Number(e.target.value))}>
        <option value="-1">Auto</option>
        {levels.map((level,i) => <option key={i} value={i}>{level.height ? level.height+'p' : 'Track '+(i+1)} · {Math.round((level.bitrate || level.bandwidth || 0)/1000)} kbps</option>)}
      </select>}
      <span role="status"><i className={status === 'Playing' ? 'on' : ''}/>{error ? 'Unavailable' : status}</span>
    </div>
    {source?.embed && <p>Private videos and disabled embeds may prevent playback. <a href={source.url} target="_blank" rel="noreferrer">Open original</a></p>}
  </>
}
