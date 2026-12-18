export function detectVideoType(value) {
  const url = typeof value === 'string' ? value.trim() : ''
  if (!url) return { error: 'Enter a video URL first.' }
  let parsed
  try { parsed = new URL(url) }
  catch { return { error: 'Enter a complete URL beginning with https://.' } }
  const { hostname, pathname, searchParams, protocol, username, password } = parsed
  if (protocol !== 'https:') return { error: 'Only HTTPS video links are supported.' }
  if (username || password || !/^https:\/\/[^/\s\\]/i.test(url) || /[\s\\]/.test(url))
    return { error: 'Use a valid HTTPS link without spaces or login credentials.' }

  const host = hostname.replace(/^www\./, '')
  const invalid = { error: 'This platform link needs a valid video ID.' }
  if (['youtube.com','m.youtube.com','music.youtube.com','youtu.be','youtube-nocookie.com'].includes(host)) {
    const [, route, video] = pathname.split('/')
    const id = host === 'youtu.be' ? route : route === 'watch' ? searchParams.get('v')
      : ['embed','shorts','live'].includes(route) ? video : ''
    if (!/^[\w-]{11}$/.test(id || '')) return invalid
    return { url, type:'YouTube', live:route === 'live',
      embed:'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1',
      history:'https://youtu.be/' + id }
  }
  if (['vimeo.com','player.vimeo.com'].includes(host)) {
    const match = pathname.match(/^\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)(?:\/([\da-z]+))?\/?$/i)
    if (!match) return invalid
    const hash = match[2] || searchParams.get('h')
    if (hash && !/^[\da-z]+$/i.test(hash)) return invalid
    return { url, type:'Vimeo', embed:'https://player.vimeo.com/video/' + match[1] +
      '?autoplay=1' + (hash ? '&h=' + hash : ''), history:hash ? null : 'https://vimeo.com/' + match[1] }
  }
  if (host === 'drive.google.com') {
    const id = pathname.match(/^\/file\/d\/([\w-]+)(?:\/|$)/)?.[1] || searchParams.get('id')
    if (!id || !/^[\w-]+$/.test(id)) return invalid
    const key = searchParams.get('resourcekey')
    return { url, type:'Google Drive', embed:'https://drive.google.com/file/d/' + id +
      '/preview' + (key ? '?resourcekey=' + encodeURIComponent(key) : '') }
  }
  const ext = pathname.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  const type = ext === 'm3u8' ? 'HLS' : ext === 'mpd' ? 'DASH'
    : ['mp4','webm','ogg','ogv','mov','m4v'].includes(ext) ? (ext === 'webm' ? 'WebM' : ext.toUpperCase()) : 'Direct'
  return { url, type }
}
