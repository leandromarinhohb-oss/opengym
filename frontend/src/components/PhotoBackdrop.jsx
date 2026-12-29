// Full-screen photo behind every screen — the backdrop the glass layers blur. Rendered into
// <body> (outside #app, whose entrance animation uses a transform that would trap a fixed
// element), so it stays put while pages scroll; a veil keeps text readable.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import bgLg from '../assets/bg-gym.webp'
import bgSm from '../assets/bg-gym-640.webp'

export default function PhotoBackdrop() {
  useEffect(() => {
    document.body.classList.add('photo-bg')
    return () => document.body.classList.remove('photo-bg')
  }, [])
  return createPortal(
    <div className="photo-backdrop" aria-hidden="true" style={{ '--bg-sm': `url(${bgSm})`, '--bg-lg': `url(${bgLg})` }} />,
    document.body
  )
}
