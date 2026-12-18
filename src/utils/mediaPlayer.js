import { probeMedia } from './detectVideoType'

const access = 'Check network access, link expiry and server CORS permissions.'
const unsupported = 'The browser cannot open this media. Check the link, permissions, format and codec.'
const protectedMedia = 'Protected playback failed. Check DRM support and access rights.'

export async function mediaPlayer(video, source, { signal, state, fail, info, blocked, tracks }) {
  const url = source.playbackUrl
  const engine = source.provider === 'unknown' ? await probeMedia(url, signal) : source.provider
  if (signal.aborted) return
  state('Loading')
  let destroy
  let recover
  const listen = (event, fn) => video.addEventListener(event, fn, { signal })
  signal.addEventListener('abort', () => {
    destroy?.()
    video.pause()
    video.removeAttribute('src')
    video.load()
  }, {once:true})
  function play() {
    if (signal.aborted) return
    video.play().catch(error => {
      if (error.name === 'NotAllowedError') blocked()
      else if (error.name !== 'AbortError' && !video.error) fail('PLAY',unsupported)
    })
  }
  listen('playing', () => state('Playing'))
  listen('pause', () => { if (!video.error && !video.ended) state('Paused') })
  listen('ended', () => state('Ended'))
  listen('waiting', () => state('Buffering'))
  listen('canplay', () => { if (video.paused) state('Ready') })
  listen('resize', () => {
    if (video.videoWidth) info({ resolution:video.videoWidth+' × '+video.videoHeight })
  })
  listen('durationchange', () => {
    const duration = video.duration
    info({ duration })
    if (engine === 'direct' && duration > 0) info({ live:duration === Infinity })
  })
  listen('error', () => {
    const code = video.error?.code
    if (!code || code === 1 || (code === 3 && recover?.())) return
    fail('MEDIA-'+code, code === 2 ? 'Media download interrupted. Check your network and retry.'
      : code === 3 ? 'Decoding failed. The codec may be unsupported or the file damaged.' : unsupported)
  })

  if (engine === 'hls') {
    info({ engine:'HLS.js' })
    const { default:Hls } = await import('hls.js')
    if (signal.aborted) return
    if (!Hls.isSupported()) {
      if (!video.canPlayType('application/vnd.apple.mpegurl')) return fail('UNSUPPORTED','This browser lacks HLS support.')
      info({ engine:'Native HLS' })
      video.src = url
      return play()
    }
    const hls = new Hls()
    destroy = () => hls.destroy()
    let recovered = false
    recover = () => {
      if (recovered || signal.aborted) return false
      recovered = true
      state('Buffering')
      hls.recoverMediaError()
      return true
    }
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal || signal.aborted) return
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && recover()) return
      const status = data.response?.code
      const part = /manifest|level/i.test(data.details) ? 'manifest' : /key/i.test(data.details) ? 'key' : 'segment'
      const reason = status === 404 ? 'Resource not found.' : [401,403].includes(status)
        ? 'Access denied. The link may have expired.' : access
      fail('HLS-'+data.details, data.type === Hls.ErrorTypes.KEY_SYSTEM_ERROR ? protectedMedia :
        data.type === Hls.ErrorTypes.MEDIA_ERROR ? unsupported : 'HLS '+part+' failed. '+reason)
    })
    hls.on(Hls.Events.LEVEL_LOADED, (_, data) => info({live:data.details.live}))
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
      tracks('Audio',hls.audioTracks, index => { hls.audioTrack = index })
    })
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      tracks('Quality', hls.levels, index => { hls.currentLevel = index })
      play()
    })
    hls.once(Hls.Events.MEDIA_ATTACHED, () => {
      if (!recovered) hls.loadSource(url)
    })
    hls.attachMedia(video)
    return
  }
  if (engine === 'dash') {
    info({engine:'DASH.js'})
    if (!window.MediaSource && !window.ManagedMediaSource) return fail('UNSUPPORTED','DASH requires Media Source support.')
    const { MediaPlayer } = await import('dashjs')
    if (signal.aborted) return
    const player = MediaPlayer().create()
    destroy = () => player.destroy()
    player.updateSettings({ debug:{ logLevel:0 } })
    player.on(MediaPlayer.events.ERROR, ({error}) => {
      const code = Number(error?.code)
      if (code === 16) return // Clock sync can fall back to local time.
      fail('DASH-'+(code || 'ERROR'), [10,11,25].includes(code) ? 'DASH manifest failed. '+access :
        [15,17,18,26,27,28].includes(code) ? 'DASH segment failed. '+access :
        code === 24 || /drm|license|key system/i.test(error?.message) ? protectedMedia : unsupported)
    })
    player.on(MediaPlayer.events.STREAM_INITIALIZED, () => {
      if (signal.aborted) return
      info({live:player.isDynamic()})
      tracks('Quality', player.getRepresentationsByType('video'), index => {
        player.updateSettings({ streaming:{ abr:{ autoSwitchBitrate:{ video:index < 0 } } } })
        if (index >= 0) player.setRepresentationForTypeByIndex('video',index)
      })
    })
    player.initialize(video,url,false)
    play()
    return
  }
  info({engine:'HTML5 video'})
  video.src = url
  play()
}
