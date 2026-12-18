import { Clipboard, Link2, Play, X } from 'lucide-react'
import { useRef, useState } from 'react'

export default function UrlInput({ value, change, submit, error }) {
  const input = useRef(null)
  const [hint, setHint] = useState('')
  function update(text) {
    setHint('')
    change(text)
    input.current.focus()
  }
  async function paste() {
    try { update(await navigator.clipboard.readText()) }
    catch {
      input.current.focus()
      setHint('Clipboard unavailable. Paste directly into the field.')
    }
  }
  return <form onSubmit={e => { e.preventDefault(); setHint(''); submit(value.trim()) }}>
    <div className="entry">
      <Link2/>
      <input ref={input} type="text" inputMode="url" autoComplete="off" spellCheck="false"
        aria-label="Video URL" placeholder="Paste a video URL here..." value={value}
        onChange={e => update(e.target.value)}/>
      {value && <button type="button" aria-label="Clear URL" onClick={() => update('')}><X/></button>}
      <button type="button" aria-label="Paste from clipboard" title="Paste from clipboard" onClick={paste}><Clipboard/></button>
      <button className="primary"><Play fill="currentColor"/>Play</button>
    </div>
    {(error || hint) && <p role="alert">{error || hint}</p>}
  </form>
}
