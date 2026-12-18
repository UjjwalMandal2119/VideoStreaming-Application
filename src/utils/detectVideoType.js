const platforms = ['youtube', 'vimeo', 'google-drive']
export const modes = { auto:'Auto Detect', direct:'Direct Video', hls:'HLS / M3U8',
  dash:'DASH / MPD', youtube:'YouTube', vimeo:'Vimeo', 'google-drive':'Google Drive' }

export function detectVideoType(value, mode = 'auto') {
  const url = typeof value === 'string' ? value.trim() : ''
  function result(provider, type, extras = {}) {
    const iframe = platforms.includes(provider)
    return { url, mode, provider, type, playbackUrl:url,
      playbackType:iframe ? 'iframe' : provider,
      capabilities:{ iframe, events:provider !== 'google-drive', adaptive:['hls','dash'].includes(provider) },
      ...extras }
  }
  function reject(error, provider = 'invalid') {
    return result(provider, 'Unavailable', { error, playbackUrl:null, capabilities:{} })
  }
  if (!url) return reject('Enter a video URL first.')
  let parsed
  try { parsed = new URL(url) }
  catch { return reject('Enter a complete URL beginning with https://.') }
  const { hostname, pathname, searchParams, protocol, username, password } = parsed
  if (protocol !== 'https:') return reject('Only HTTPS links are supported.', 'unsupported')
  if (username || password || !/^https:\/\/[^/\s\\]/i.test(url) || /[\s\\\x00-\x1f]/.test(url))
    return reject('Use an HTTPS URL without spaces or login credentials.')
  const host = hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '')
  let path = pathname
  try { path = decodeURI(pathname) } catch { /* Preserve opaque paths. */ }
  let platform
  if (['youtube.com','m.youtube.com','music.youtube.com','youtu.be','youtube-nocookie.com'].includes(host)) platform = 'youtube'
  if (['vimeo.com','player.vimeo.com'].includes(host)) platform = 'vimeo'
  if (host === 'drive.google.com') platform = 'google-drive'
  if (!Object.hasOwn(modes, mode) || (mode !== 'auto' && (platform || platforms.includes(mode)) && platform !== mode))
    return reject('The selected player does not match this link. Choose Auto Detect.', 'unsupported')

  if (platform === 'youtube') {
    const [, route, video] = path.split('/')
    const id = host === 'youtu.be' ? route : route === 'watch' ? searchParams.get('v')
      : ['embed','shorts','live'].includes(route) ? video : ''
    if (!/^[\w-]{11}$/.test(id || '')) return reject('Use a YouTube link with an 11-character video ID.')
    const params = new URLSearchParams({ enablejsapi:1, playsinline:1, autoplay:1, origin:globalThis.location?.origin || '' })
    return result(platform,'YouTube',{ id, playbackUrl:'https://www.youtube.com/embed/'+id+'?'+params,
      history:'https://youtu.be/'+id, original:'https://www.youtube.com/watch?v='+id })
  }
  if (platform === 'vimeo') {
    const match = path.match(/^\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)(?:\/([\da-z]+))?\/?$/i)
    if (!match) return reject('Use a Vimeo link with a numeric video ID.')
    const hash = match[2] || searchParams.get('h')
    if (hash && !/^[\da-z]+$/i.test(hash)) return reject('Invalid Vimeo privacy hash.')
    return result(platform,'Vimeo',{ playbackUrl:'https://player.vimeo.com/video/'+match[1]+'?autoplay=1'+(hash ? '&h='+hash : ''),
      original:'https://vimeo.com/'+match[1]+(hash ? '/'+hash : ''), history:hash ? null : 'https://vimeo.com/'+match[1] })
  }
  if (platform === 'google-drive') {
    const id = path.match(/^\/file\/d\/([\w-]+)(?:\/|$)/)?.[1] || searchParams.get('id')
    if (!id || !/^[\w-]+$/.test(id)) return reject('Use a Google Drive file sharing link.')
    const key = searchParams.get('resourcekey')
    const base = 'https://drive.google.com/file/d/'+id
    const suffix = key ? '?resourcekey='+encodeURIComponent(key) : ''
    return result(platform,'Google Drive',{ playbackUrl:base+'/preview'+suffix, original:base+'/view'+suffix })
  }
  const ext = path.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  const known = ['mp4','webm','ogg','ogv','mov','m4v'].includes(ext)
  const provider = mode !== 'auto' ? mode : ext === 'm3u8' ? 'hls' : ext === 'mpd' ? 'dash' : known ? 'direct' : 'unknown'
  const type = provider === 'direct' && known ? (ext === 'webm' ? 'WebM' : ext.toUpperCase()) : modes[provider]?.split(' /')[0] || 'Unknown'
  return result(provider,type)
}

export async function probeMedia(url, signal) {
  const request = new AbortController()
  const abort = () => request.abort()
  signal.addEventListener('abort', abort)
  const timer = setTimeout(abort, 2200)
  try {
    const response = await fetch(url, { method:'HEAD', signal:request.signal, credentials:'omit' })
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if (response.ok && mime === 'application/dash+xml') return 'dash'
    if (response.ok && /^(application|audio)\/(vnd\.apple\.mpegurl|x-mpegurl|mpegurl)$/.test(mime)) return 'hls'
  } catch { /* HEAD can fail even when the browser can play the media. */ }
  finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
  return 'direct'
}
