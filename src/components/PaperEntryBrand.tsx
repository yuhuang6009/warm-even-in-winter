import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import ShinyText from './ShinyText'

const TEXTS = ['冬だが暖かい', 'Other World →']
const HOLD_MS = 6000

const MAX_PIXELS = 600
const STEP = 1 / 240
const PIXEL_SIZE = 8
const SPREAD_MS = 600
const PIXEL_MS = 520
const RANDOMNESS = 0.15
const BOUNCE = 0.25

interface Point {
  x: number
  y: number
}

interface View {
  index: number
  origin: Point | null
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

const hash = (index: number) => {
  let h = Math.imul(index + 1, 0x27d4eb2d)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const round = (value: number) => Math.round(value * 10) / 10

const squarePath = (x: number, y: number, half: number) => {
  const x0 = round(x - half)
  const x1 = round(x + half)
  const y0 = round(y - half)
  const y1 = round(y + half)
  return `M${x0} ${y0}H${x1}V${y1}H${x0}Z`
}

function PaperEntryBrand() {
  const [view, setView] = useState<View>({ index: 0, origin: null })
  const [hovered, setHovered] = useState(false)
  const revealRef = useRef<HTMLSpanElement>(null)
  const { index, origin } = view

  // 待机定时轮换；鼠标悬停时停表，锁在 Other World
  useEffect(() => {
    if (hovered) return undefined
    const id = window.setTimeout(() => {
      setView(v => ({ index: (v.index + 1) % TEXTS.length, origin: null }))
    }, HOLD_MS)
    return () => window.clearTimeout(id)
  }, [index, hovered])

  // 换字：旧字随重渲染立即消失，新字从零开始逐像素长出
  useLayoutEffect(() => {
    const el = revealRef.current
    if (!el) return undefined
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const width = el.clientWidth
    const height = el.clientHeight
    if (reduce || !width || !height) {
      el.style.clipPath = ''
      el.style.visibility = ''
      return undefined
    }

    let size = PIXEL_SIZE
    let columns = Math.max(1, Math.ceil(width / size))
    let rows = Math.max(1, Math.ceil(height / size))
    if (columns * rows > MAX_PIXELS) {
      size = Math.ceil(size * Math.sqrt((columns * rows) / MAX_PIXELS))
      columns = Math.max(1, Math.ceil(width / size))
      rows = Math.max(1, Math.ceil(height / size))
    }
    const stride = size
    const startX = (width - columns * stride) / 2
    const startY = (height - rows * stride) / 2
    const count = columns * rows
    const cx = new Float32Array(count)
    const cy = new Float32Array(count)
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = row * columns + column
        cx[i] = startX + column * stride + size / 2
        cy[i] = startY + row * stride + size / 2
      }
    }

    const px = origin ? origin.x : width / 2
    const py = origin ? origin.y : height / 2
    const reach = Math.max(
      Math.hypot(px, py),
      Math.hypot(width - px, py),
      Math.hypot(px, height - py),
      Math.hypot(width - px, height - py),
      1,
    )
    const orders = new Float32Array(count)
    let first = Infinity
    for (let i = 0; i < count; i++) {
      orders[i] = (Math.hypot(cx[i] - px, cy[i] - py) / reach) * (1 - RANDOMNESS) + hash(i) * RANDOMNESS
      if (orders[i] < first) first = orders[i]
    }
    const now0 = performance.now()
    const flipAt = new Float64Array(count)
    for (let i = 0; i < count; i++) flipAt[i] = now0 + (orders[i] - first) * SPREAD_MS

    const value = new Float32Array(count)
    const velocity = new Float32Array(count)
    const omega = (Math.PI * 2) / (PIXEL_MS / 1000)
    const zeta = clamp(1 - BOUNCE, 0.15, 1)
    const half = size / 2
    const cover = 0.5
    let last = now0
    let raf = 0
    let alive = true

    el.style.clipPath = ''
    el.style.visibility = 'hidden'

    const frame = (now: number) => {
      if (!alive) return
      const elapsed = clamp((now - last) / 1000, 0, 1 / 20)
      last = now
      const steps = Math.max(1, Math.ceil(elapsed / STEP))
      const dt = elapsed / steps
      let moving = false
      let path = ''
      for (let i = 0; i < count; i++) {
        let x = value[i]
        let v = velocity[i]
        if (now >= flipAt[i]) {
          for (let n = 0; n < steps; n++) {
            v += (-omega * omega * (x - 1) - 2 * zeta * omega * v) * dt
            x += v * dt
          }
          if (Math.abs(x - 1) > 0.001 || Math.abs(v) > 0.01) moving = true
          else {
            x = 1
            v = 0
          }
        } else {
          moving = true
        }
        value[i] = x
        velocity[i] = v
        if (x <= 0.002) continue
        const s = Math.min(x * 1.08, 1.25) * (half + cover * smoothstep(0.6, 0.93, x))
        path += squarePath(cx[i], cy[i], s)
      }
      if (path) {
        el.style.visibility = ''
        el.style.clipPath = `path('${path}')`
      } else {
        el.style.visibility = 'hidden'
      }
      if (moving) {
        raf = requestAnimationFrame(frame)
      } else {
        el.style.clipPath = ''
        el.style.visibility = ''
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      el.style.clipPath = ''
      el.style.visibility = ''
    }
  }, [view])

  const handlePointerEnter = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'touch') return
    setHovered(true)
    if (index !== 0) return
    const rect = revealRef.current?.getBoundingClientRect()
    const point = rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null
    setView({ index: 1, origin: point })
  }

  const handlePointerLeave = () => setHovered(false)

  return (
    <a
      href="https://yuhuang6009.github.io/anno-paper/"
      title="Open the paper edition"
      aria-label="冬だが暖かい / Other World — open the paper edition"
      className="relative inline-grid p-2 -m-2 text-white italic text-xl sm:text-2xl font-serif"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {TEXTS.map(text => (
        <span
          key={text}
          aria-hidden="true"
          className="invisible whitespace-nowrap col-start-1 row-start-1"
        >
          {text}
        </span>
      ))}
      <span
        key={index}
        ref={revealRef}
        aria-hidden="true"
        className="whitespace-nowrap col-start-1 row-start-1 justify-self-start"
      >
        <ShinyText
          text={TEXTS[index]}
          color="#ffffff"
          shineColor="#ffd9a0"
          speed={2.4}
          delay={0.8}
          shineWidth={45}
          glow={0.22}
        />
      </span>
    </a>
  )
}

export default PaperEntryBrand
