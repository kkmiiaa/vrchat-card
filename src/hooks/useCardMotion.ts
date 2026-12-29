'use client'

/** 共有ページのカードの動き: 登場アニメ、マウス・端末の傾き、ドラッグして離すと戻る。 */
import { useEffect, useRef, useState } from 'react'

export function useCardMotion(ready: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragOrigin = useRef({ mx: 0, my: 0, ox: 0, oy: 0 })
  const gyroPermissionAsked = useRef(false)
  const isMobile = useRef(typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches)
  const [entered, setEntered] = useState<'hidden' | 'entering' | 'done'>('hidden')

  // カードが表示されたら入場アニメを起動し、完了後にクラスを外す
  useEffect(() => {
    if (!ready) return
    const t1 = setTimeout(() => { setEntered('entering') }, 50)
    const t2 = setTimeout(() => { setEntered('done') }, 50 + 700)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [ready])

  useEffect(() => {
    function onEnd() {
      if (!dragging) return
      setDragging(false)
      setOffset({ x: 0, y: 0 })
    }
    window.addEventListener('mouseup', onEnd)
    window.addEventListener('touchend', onEnd)
    return () => {
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchend', onEnd)
    }
  }, [dragging])

  // モバイル: デバイス傾きでtilt
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    function onOrientation(e: DeviceOrientationEvent) {
      const beta = Math.max(-30, Math.min(30, (e.beta ?? 0) - 20))
      const gamma = Math.max(-30, Math.min(30, e.gamma ?? 0))
      setTilt({ x: beta * 0.3, y: gamma * 0.3 })
    }
    window.addEventListener('deviceorientation', onOrientation)
    return () => window.removeEventListener('deviceorientation', onOrientation)
  }, [])

  const startDrag = (x: number, y: number) => {
    setDragging(true)
    dragOrigin.current = { mx: x, my: y, ox: offset.x, oy: offset.y }
  }
  const drag = (x: number, y: number) => setOffset({
    x: x - dragOrigin.current.mx + dragOrigin.current.ox,
    y: y - dragOrigin.current.my + dragOrigin.current.oy,
  })

  const shadowX = -tilt.y * 4 + offset.x * 0.3
  const shadowY = tilt.x * 4 + offset.y * 0.3
  const shadowBlur = 60 + Math.abs(tilt.x) * 3 + Math.abs(tilt.y) * 3
  const shadow = `${shadowX}px ${shadowY + 16}px ${shadowBlur}px rgba(0,0,0,0.25), 0 4px 16px rgba(0,0,0,0.12)`

  return {
    className: entered === 'hidden' ? 'w-full opacity-0' : entered === 'entering' ? 'w-full card-enter' : 'w-full',
    props: {
      ref,
      onMouseMove(e: React.MouseEvent) {
        if (isMobile.current) return
        if (dragging) return drag(e.clientX, e.clientY)
        const rect = ref.current?.getBoundingClientRect()
        if (!rect) return
        const dx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2)
        const dy = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2)
        setTilt({ x: -dy * 10, y: dx * 10 })
      },
      onMouseLeave() {
        if (isMobile.current || dragging) return
        setTilt({ x: 0, y: 0 })
      },
      onMouseDown(e: React.MouseEvent) {
        e.preventDefault()
        startDrag(e.clientX, e.clientY)
      },
      async onTouchStart(e: React.TouchEvent) {
        startDrag(e.touches[0].clientX, e.touches[0].clientY)
        // iOS 13+: ユーザーのタップを起点にジャイロ許可を要求（一度だけ）
        if (gyroPermissionAsked.current) return
        gyroPermissionAsked.current = true
        const DevOri = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
        if (typeof DevOri.requestPermission === 'function') await DevOri.requestPermission().catch(() => {})
      },
      // モバイルではタッチ位置による傾きは行わない（ジャイロのみ）
      onTouchMove(e: React.TouchEvent) {
        if (dragging) drag(e.touches[0].clientX, e.touches[0].clientY)
      },
    },
    style: {
      transform: `translate(${offset.x}px, ${offset.y}px) perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
      transition: dragging ? 'none' : 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)',
      willChange: 'transform',
      cursor: dragging ? 'grabbing' : 'grab',
      position: 'relative',
      touchAction: 'none',
      filter: `drop-shadow(${shadow})`,
    } satisfies React.CSSProperties,
  }
}
