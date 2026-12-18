import { Sun, Moon } from 'lucide-react'

export default function Header({ light, toggle }) {
  return <header><div>
    <strong><img src="/favicon.svg" alt="" width="36"/>Stream<span>Hub</span></strong>
    <button onClick={toggle} aria-label={light ? 'Use dark theme' : 'Use light theme'}>
      {light ? <Moon/> : <Sun/>}
    </button>
  </div></header>
}
