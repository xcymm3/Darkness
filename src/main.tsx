import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { View } from 'react-native'
import { Client } from './game/client.ts'
import { loadArt } from './game/paint.ts'
import './game/game.css'

function Garden() {
  const mount = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = mount.current!
    let game: Client | undefined,
      frame = 0,
      disposed = false
    async function boot() {
      const art = await loadArt()
      if (disposed) return
      game = new Client(el, art)
      if (import.meta.env.DEV && new URLSearchParams(location.search).has('sandbox'))
        game.dev = (await import('./developer/panel.ts')).tools
      await game.load()
      if (disposed) return
      const loop = (now: number) => {
        game?.frame(now)
        frame = requestAnimationFrame(loop)
      }
      frame = requestAnimationFrame(loop)
    }
    boot().catch((e) => {
      el.textContent = '庭园载入失败，请刷新重试。' + String(e)
    })
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      game?.dispose()
    }
  }, [])
  return (
    <View accessibilityLabel="月影庭园">
      <div ref={mount} className="garden">正在点亮庭园…</div>
    </View>
  )
}
createRoot(document.getElementById('root')!).render(<Garden />)
