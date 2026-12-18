const youtubeErrors = {
  2:'Invalid YouTube video parameters.',
  5:'YouTube could not play this video in the browser.',
  100:'This YouTube video is unavailable or private.',
  101:'The owner disabled embedding. Watch on YouTube.',
  150:'Embedding is restricted. Watch on YouTube.',
  153:'YouTube did not receive a referrer or client identification. Check browser privacy settings.'
}

// A shared script can finish loading after its first player has been removed.
const scripts = new Map()
function loadAPI(youtube) {
  const src = youtube ? 'https://www.youtube.com/iframe_api' : 'https://player.vimeo.com/api/player.js'
  const get = () => youtube ? window.YT?.Player : window.Vimeo?.Player
  if (get()) return Promise.resolve(get())
  if (scripts.has(src)) return scripts.get(src)
  const pending = new Promise((resolve,reject) => {
    const script = document.createElement('script')
    function finish() {
      clearTimeout(timer)
      if (youtube && window.onYouTubeIframeAPIReady === finish) delete window.onYouTubeIframeAPIReady
      if (get()) resolve(get())
      else {
        scripts.delete(src)
        script.remove()
        reject(new Error('Provider API unavailable'))
      }
    }
    const timer = setTimeout(finish, 15000)
    if (youtube) window.onYouTubeIframeAPIReady = finish
    else script.onload = finish
    script.onerror = finish
    script.src = src
    document.head.append(script)
  })
  scripts.set(src,pending)
  return pending
}

export async function embedPlayer(host, source, { signal, state, fail, info, blocked }) {
  const youtube = source.provider === 'youtube'
  const drive = source.provider === 'google-drive'
  const Player = drive ? null : await loadAPI(youtube)
  if (signal.aborted) return
  const frame = document.createElement('iframe')
  frame.title = source.type+' player'
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.allowFullscreen = true
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.src = source.playbackUrl
  let player
  signal.addEventListener('abort', () => {
    frame.onload = null
    frame.onerror = null
    frame.remove()
    player?.destroy()?.catch?.(() => {})
  }, { once:true })
  frame.onerror = () => fail('FRAME','The provider frame could not load.')
  if (drive) frame.onload = () => state('Preview loaded · playback unverified')
  host.append(frame)
  if (drive) return
  if (youtube) {
    player = new Player(frame, { events:{
      onReady:() => state('Ready'),
      onAutoplayBlocked:blocked,
      onStateChange:({ data, target }) => {
        if (signal.aborted) return
        const label = {0:'Ended',1:'Playing',2:'Paused',3:'Buffering',5:'Ready'}[data]
        if (label) state(label)
        if (data === 1) info({ duration:target.getDuration() })
      },
      onError:({data}) => fail('YT-'+Number(data), youtubeErrors[data] || 'YouTube playback failed.')
    } })
    return
  }
  const vimeoError = error => {
    const denied = ['PrivacyError','PasswordError'].includes(error?.name)
    fail(denied ? 'VIMEO-ACCESS' : 'VIMEO', denied ? 'Vimeo requires permission or a password.' :
      'Vimeo could not load this video. Check availability and embedding permissions.')
  }
  player = new Player(frame)
  player.on('error', error => {
    if (error.method !== 'play') vimeoError(error)
  })
  for (const [event,label] of Object.entries({ playing:'Playing', pause:'Paused', ended:'Ended', bufferstart:'Buffering' })) {
    player.on(event, () => state(label))
  }
  player.on('bufferend', () => {
    if (!signal.aborted) player.getPaused().then(paused => state(paused ? 'Paused' : 'Playing')).catch(() => {})
  })
  player.on('loaded', () => {
    if (signal.aborted) return
    Promise.all([player.getDuration(),player.getVideoWidth(),player.getVideoHeight()])
      .then(([duration,w,h]) => info({duration,resolution:w+' × '+h})).catch(() => {})
  })
  try {
    await player.ready()
    if (signal.aborted) return
    state('Ready')
    await player.play()
  } catch (error) {
    if (error.name === 'NotAllowedError') blocked()
    else vimeoError(error)
  }
}
