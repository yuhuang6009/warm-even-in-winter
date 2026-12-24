import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { CREDIT_LINKS } from '../data/credits'
import PaperEntryBrand from '../components/PaperEntryBrand'

const VIDEOS = [
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_081127_0992a171-d3c6-4978-8213-0ec5df8b6d63.mp4',
    label: 'Golden Hour',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_092026_dd05b805-ea0f-40b2-8c52-332b88502592.mp4',
    label: 'Still Water',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_081042_df7202bf-bd80-4b2b-bbc6-1f09ba2870e9.mp4',
    label: 'Deep Woods',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_080959_4cac5234-3573-464e-a5b7-76b94b8a7d61.mp4',
    label: 'Quiet Dawn',
  },
]

const OVERLAY =
  'https://soft-zoom-63098134.figma.site/_assets/v11/0b4a435b2df2747593c43d7a1c9b4578f7d8d90c.png'

// 后端地址：构建时通过 VITE_BACKEND_URL 注入（如 https://ai-workbench.onrender.com）。
// 目前仅邮件订阅用它；不设该变量时为空串 → 走同源相对路径。
const BACKEND = ((import.meta.env.VITE_BACKEND_URL as string | undefined) ?? '').replace(/\/+$/, '')

// 本地 FastAPI 同时托管作品集站（/portfolio）；纯静态托管（GitHub Pages）没有该路由。
// 先探测 /api/projects，探测成功才把「作品集」指向真作品集，否则回退站内技能页。
const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)

const UI_FONT = { fontFamily: "'system-ui', sans-serif" }

const HERO_FADE_MS = 1000
const HERO_WARMUP_DELAY_MS = 300
const HERO_SWITCH_TIMEOUT_MS = 20000

type PendingHero = { index: number; timeout: number }

const HERO_TITLE = 'Warm Even\nin Winter'

const HERO_DESC =
  'A personal site for one AI learner — an anime-style portfolio, a full-featured workbench, and Xiaonuan the AI hostess who keeps you company through weather, plans, and every small win. 🌸'

function Home() {
  const navigate = useNavigate()
  const [activeVideo, setActiveVideo] = useState(0)
  const [pendingVideo, setPendingVideo] = useState<number | null>(null)
  const [videoStatus, setVideoStatus] = useState('')
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([])
  const activeVideoRef = useRef(0)
  const pendingHeroRef = useRef<PendingHero | null>(null)
  const fadingOutRef = useRef<number | null>(null)
  const queuedVideoRef = useRef<number | null>(null)
  const colorTimerRef = useRef<number | undefined>(undefined)
  const fadeTimerRef = useRef<number | undefined>(undefined)
  const warmupTimerRef = useRef<number | undefined>(undefined)
  const warmupStartedRef = useRef(false)
  const playedVideosRef = useRef(new Set<number>())
  const [menuOpen, setMenuOpen] = useState(false)
  const [email, setEmail] = useState('')
  // 已登录过（localStorage 有用户）则按钮直接显示「登录」
  const [emailState, setEmailState] = useState<'idle' | 'sending' | 'subscribed' | 'error'>(
    () => (localStorage.getItem('lumora.user') ? 'subscribed' : 'idle'),
  )
  const darkMode = activeVideo === 2
  const [hasPortfolioBackend, setHasPortfolioBackend] = useState(Boolean(BACKEND) || IS_LOCAL_HOST)

  // ---- 全站页面转场 ----
  const [pageIn, setPageIn] = useState(true) // 首屏遮罩：初始盖住，随后淡出
  const [navLeaving, setNavLeaving] = useState(false) // 点击导航：遮罩淡入后跳转

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setPageIn(false))
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  // 作品集站由 FastAPI 提供；纯静态托管探测失败时保持站内 #/skills
  useEffect(() => {
    if (BACKEND) return
    let cancelled = false
    fetch(`${BACKEND}/api/projects`)
      .then((resp) => {
        if (!resp.ok) throw new Error('portfolio backend unavailable')
        return resp.json()
      })
      .then((data: unknown) => {
        if (!cancelled) setHasPortfolioBackend(Array.isArray(data))
      })
      .catch(() => {
        if (!cancelled) setHasPortfolioBackend(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // ---- WarpText：动态加载无类型 JS 模块（副作用自动扫描 data-warp-text 并初始化）----
  useEffect(() => {
    let cancelled = false
    // @ts-ignore warp-text.js 为无类型 JS 模块
    import('../warp-text.js')
      .then(() => {
        if (!cancelled) console.log('[WarpText] 已就绪')
      })
      .catch((err) => {
        console.warn('[WarpText] 加载失败，保留原始文字。', err)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 浏览器后退/前进（bfcache 恢复）时重置转场状态，避免遮罩残留导致黑屏
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      // 解除“离开中”锁定，并重新走一遍首屏淡出
      setNavLeaving(false)
      setPageIn(true)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setPageIn(false))
      })
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  const go = (href: string) => {
    if (navLeaving) return
    setNavLeaving(true)
    window.setTimeout(() => {
      // #/ 开头为 SPA 站内路由 → navigate()；其余（如后端 /portfolio）→ 整页跳转
      if (href.startsWith('#')) navigate(href.slice(1))
      else window.location.href = href
    }, 420)
  }

  const submitEmail = async () => {
    if (emailState === 'sending' || emailState === 'subscribed') return
    const value = email.trim()
    if (!value) return
    setEmailState('sending')
    try {
      const resp = await fetch(`${BACKEND}/api/early-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value }),
      })
      if (!resp.ok) throw new Error('bad response')
      setEmailState('subscribed')
    } catch {
      setEmailState('error')
    }
  }

  // 订阅成功后按钮变「登录」，点击进入控制台（邮箱存 localStorage）
  const login = () => {
    if (navLeaving) return
    const saved = localStorage.getItem('lumora.user')
    const value = (email.trim() || saved || '').trim()
    if (!value) return
    localStorage.setItem('lumora.user', value)
    setNavLeaving(true)
    window.setTimeout(() => navigate('/console'), 420)
  }

  // Only Golden Hour has a src at mount. The other sources are attached after
  // the visible video can play through, or as soon as the user selects one.
  const prepareVideo = (i: number, retry = false) => {
    const video = videoRefs.current[i]
    if (!video) return null
    if (!video.getAttribute('src')) video.src = VIDEOS[i].url
    else if (retry && video.error) video.load()
    return video
  }

  const scheduleVideoWarmup = (i: number, video: HTMLVideoElement) => {
    if (warmupStartedRef.current || warmupTimerRef.current !== undefined ||
        i !== activeVideoRef.current || pendingHeroRef.current ||
        !playedVideosRef.current.has(i) || video.paused ||
        video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return

    // Give the active scene the network and decoder first. preload is a hint:
    // the browser can choose how much to buffer, especially on mobile.
    warmupTimerRef.current = window.setTimeout(() => {
      warmupTimerRef.current = undefined
      if (i !== activeVideoRef.current || pendingHeroRef.current ||
          video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return
      warmupStartedRef.current = true
      VIDEOS.forEach((_, index) => {
        if (index !== i) prepareVideo(index)
      })
    }, HERO_WARMUP_DELAY_MS)
  }

  const cancelPendingHero = (message = '') => {
    const pending = pendingHeroRef.current
    if (!pending) return
    pendingHeroRef.current = null
    window.clearTimeout(pending.timeout)
    if (pending.index !== activeVideoRef.current) videoRefs.current[pending.index]?.pause()
    setPendingVideo(null)
    setVideoStatus(message)
  }

  const finishVideoFade = () => {
    const previous = fadingOutRef.current
    if (previous === null) return
    fadingOutRef.current = null
    window.clearTimeout(fadeTimerRef.current)
    fadeTimerRef.current = undefined
    videoRefs.current[previous]?.pause()
    const queued = queuedVideoRef.current
    queuedVideoRef.current = null
    if (queued !== null && queued !== activeVideoRef.current) {
      switchVideo(queued)
    } else {
      const current = videoRefs.current[activeVideoRef.current]
      if (current) scheduleVideoWarmup(activeVideoRef.current, current)
    }
  }

  const finishHeroSelection = (pending: PendingHero, video: HTMLVideoElement) => {
    if (pendingHeroRef.current !== pending || video.paused ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return

    // Keep the old scene visible until play() / playing confirms the new one
    // has a decoded frame. Retain both during the original 1s crossfade.
    const previous = activeVideoRef.current
    pendingHeroRef.current = null
    window.clearTimeout(pending.timeout)
    activeVideoRef.current = pending.index
    fadingOutRef.current = previous
    setActiveVideo(pending.index)
    setPendingVideo(null)
    setVideoStatus('')

    // 场景换肤（Deep Woods 深色文字）后，刷新 WarpText 纹理颜色
    // 等 transition-colors(700ms) 过渡完成后再刷新，避免取到中间色
    colorTimerRef.current = window.setTimeout(() => {
      ;(window as unknown as { warpText?: { refreshColors: () => void } }).warpText?.refreshColors()
    }, 800)
    // Normally transitionend releases the outgoing video. The fallback also
    // handles background tabs or interrupted transitions without getting stuck.
    fadeTimerRef.current = window.setTimeout(finishVideoFade, HERO_FADE_MS + 1000)
  }

  const onVideoPlaying = (i: number, video: HTMLVideoElement) => {
    playedVideosRef.current.add(i)
    const pending = pendingHeroRef.current
    if (pending?.index === i) finishHeroSelection(pending, video)
    if (i === activeVideoRef.current) scheduleVideoWarmup(i, video)
  }

  const switchVideo = (i: number) => {
    // Do not interrupt an in-progress crossfade. Remember the latest click
    // instead of dropping it, even if the compositor is slow.
    if (fadingOutRef.current !== null) {
      const queued = i === activeVideoRef.current ? null : i
      queuedVideoRef.current = queued
      setPendingVideo(queued)
      setVideoStatus(queued === null ? '' : `正在等待切换到 ${VIDEOS[i].label}…`)
      return
    }
    if (pendingHeroRef.current?.index === i) return
    cancelPendingHero()
    if (i === activeVideoRef.current) {
      const current = videoRefs.current[i]
      if (current) {
        if (current.error) current.load()
        if (current.paused) void current.play().catch(() => setVideoStatus(`无法加载 ${VIDEOS[i].label}，请重试。`))
        else scheduleVideoWarmup(i, current)
      }
      return
    }
    const video = prepareVideo(i, true)
    if (!video) return

    const fail = () => {
      if (pendingHeroRef.current !== pending) return
      cancelPendingHero(`无法加载 ${VIDEOS[i].label}，请重试。`)
      const current = videoRefs.current[activeVideoRef.current]
      if (current) scheduleVideoWarmup(activeVideoRef.current, current)
    }
    const pending: PendingHero = { index: i, timeout: window.setTimeout(fail, HERO_SWITCH_TIMEOUT_MS) }
    pendingHeroRef.current = pending
    setPendingVideo(i)
    setVideoStatus(`正在加载 ${VIDEOS[i].label}…`)
    // Call play() from the click handler for browsers requiring a user gesture.
    // A superseded request is ignored; cancellation pauses its hidden video.
    void video.play().then(() => finishHeroSelection(pending, video)).catch(fail)
  }

  useEffect(() => () => {
    // Invalidate outstanding callbacks on navigation/unmount (including StrictMode).
    const pending = pendingHeroRef.current
    pendingHeroRef.current = null
    if (pending) window.clearTimeout(pending.timeout)
    window.clearTimeout(warmupTimerRef.current)
    warmupTimerRef.current = undefined
    window.clearTimeout(colorTimerRef.current)
    window.clearTimeout(fadeTimerRef.current)
    fadingOutRef.current = null
    queuedVideoRef.current = null
  }, [])

  // 本地后端可用时保留作品集/控制台入口；GitHub Pages 纯静态托管只保留一个控制台入口
  const navLinks = hasPortfolioBackend
    ? [
        { label: '作品集', href: `${BACKEND}/portfolio` },
        { label: '控制台', href: '#/console' },
      ]
    : []

  // 本地后端可用时，「进入工作台」回到完整工作台；纯静态托管下进 React 控制台
  const workbenchHref = hasPortfolioBackend ? `${BACKEND}/workbench` : '#/console'

  return (
    <section className="relative w-full h-screen overflow-hidden bg-black">
      {/* Background video stack */}
      {VIDEOS.map((v, i) => (
        <video
          key={v.url}
          className={`absolute inset-0 w-full h-full object-cover video-layer ${
            i === activeVideo ? 'opacity-100' : 'opacity-0'
          }`}
          ref={(video) => { videoRefs.current[i] = video }}
          // React owns the initial src; prepareVideo attaches the other sources
          // directly so a user click can immediately call play().
          src={i === 0 ? v.url : undefined}
          autoPlay={i === 0}
          preload="auto"
          muted
          loop
          playsInline
          onPlaying={(event) => onVideoPlaying(i, event.currentTarget)}
          onCanPlayThrough={(event) => scheduleVideoWarmup(i, event.currentTarget)}
          onTransitionEnd={(event) => {
            if (event.propertyName === 'opacity' && fadingOutRef.current === i) finishVideoFade()
          }}
        />
      ))}

      {/* Transparent PNG overlay */}
      <div
        className="absolute inset-0 z-[1] bg-cover bg-center train-bob"
        style={{ backgroundImage: `url(${OVERLAY})` }}
      />

      {/* Content layer */}
      <div className="relative z-[2] flex flex-col h-full">
        {/* Navigation */}
        <nav className="flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-6">
          <PaperEntryBrand />

          <div
            className="hidden md:flex items-center liquid-glass rounded-full px-2 py-2 gap-1"
            style={UI_FONT}
          >
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault()
                  go(link.href)
                }}
                className="px-4 py-2 text-sm text-white/90 hover:text-white transition-colors rounded-full whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
            <a
              href={workbenchHref}
              onClick={(e) => {
                e.preventDefault()
                go(workbenchHref)
              }}
              className={
                hasPortfolioBackend
                  ? 'ml-1 bg-white text-black rounded-full px-5 py-2 text-sm font-medium hover:bg-gray-100 transition-colors whitespace-nowrap'
                  : 'px-4 py-2 text-sm text-white/90 hover:text-white transition-colors rounded-full whitespace-nowrap'
              }
            >
              {hasPortfolioBackend ? '进入工作台 ⚡' : '进入控制台 →'}
            </a>
          </div>

          <button
            className="md:hidden liquid-glass rounded-full w-10 h-10 flex items-center justify-center relative"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            <Menu
              className={`absolute w-5 h-5 text-white transition-all duration-300 ${
                menuOpen
                  ? 'opacity-0 rotate-90 scale-75'
                  : 'opacity-100 rotate-0 scale-100'
              }`}
            />
            <X
              className={`absolute w-5 h-5 text-white transition-all duration-300 ${
                menuOpen
                  ? 'opacity-100 rotate-0 scale-100'
                  : 'opacity-0 -rotate-90 scale-75'
              }`}
            />
          </button>
        </nav>

        {/* Hero content */}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5">
          <div className="liquid-glass rounded-full px-4 sm:px-5 py-2 mb-5 sm:mb-7">
            <span
              className={`text-sm transition-colors duration-700 ${
                darkMode ? 'text-[#182C41]' : 'text-white/90'
              }`}
              style={UI_FONT}
            >
              Already finding warmth in a noisy world
            </span>
          </div>

          <h1
            data-warp-text
            data-text={HERO_TITLE}
            className={`relative font-serif font-normal transition-colors duration-700 text-4xl sm:text-5xl md:text-7xl lg:text-[5.5rem] leading-[1.1] max-w-4xl ${
              darkMode ? 'text-[#182C41]' : 'text-white'
            }`}
          >
            Warm Even
            <br />
            in Winter
          </h1>

          <p
            data-warp-text
            data-text={HERO_DESC}
            className={`hero-desc mt-5 sm:mt-7 max-w-xl leading-relaxed transition-colors duration-700 ${
              darkMode ? 'text-[#182C41]/80' : 'text-white/80'
            }`}
            style={UI_FONT}
          >
            {HERO_DESC}
          </p>

          <div
            className={`liquid-glass rounded-full flex items-center max-w-[320px] sm:max-w-sm w-full mt-7 sm:mt-9 p-1.5 pl-1 transition-colors duration-700 ${
              darkMode ? 'text-[#182C41]' : 'text-white'
            }`}
            style={UI_FONT}
          >
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (emailState === 'error') setEmailState('idle')
              }}
              placeholder="你的邮箱"
              className={`bg-transparent outline-none flex-1 px-4 py-2.5 text-sm min-w-0 ${
                darkMode
                  ? 'text-[#182C41] placeholder-[#182C41]/50'
                  : 'text-white placeholder-white/50'
              }`}
            />
            <button
              onClick={emailState === 'subscribed' ? login : submitEmail}
              className="bg-white text-black rounded-full px-4 sm:px-5 py-2.5 text-sm font-medium hover:bg-gray-100 transition-colors whitespace-nowrap shrink-0"
            >
              {emailState === 'subscribed'
                ? '登录 →'
                : emailState === 'sending'
                  ? '…'
                  : '订阅更新'}
            </button>
          </div>

          {/* Video switcher */}
          <div className="flex items-center gap-4 sm:gap-6 mt-7 sm:mt-9" style={UI_FONT}>
            {VIDEOS.map((v, i) => (
              <button
                key={v.label}
                onClick={() => switchVideo(i)}
                aria-pressed={activeVideo === i}
                aria-busy={pendingVideo === i}
                className={`text-sm transition-all duration-300 border-b-2 pb-1 ${pendingVideo === i ? 'animate-pulse ' : ''}${
                  activeVideo === i
                    ? darkMode
                      ? 'text-[#182C41] border-[#182C41]'
                      : 'text-white border-white'
                    : `${darkMode ? 'text-[#182C41]' : 'text-white'} opacity-50 border-transparent hover:opacity-80`
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <span role="status" className="sr-only">{videoStatus}</span>
        </div>

        {/* Bottom links */}
        <div className="pb-5 sm:pb-7 px-5">
          <div className="flex items-center justify-center gap-5 sm:gap-7" style={UI_FONT}>
            {CREDIT_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                aria-label={link.hint}
                className={`hero-link group relative p-1 transition-colors duration-300 ${
                  darkMode ? 'text-[#182C41]/55 hover:text-[#182C41]' : 'text-white/55 hover:text-white'
                }`}
              >
                <span className="block w-[18px] h-[18px]">{link.icon}</span>
                <span className="hero-link__tip">{link.hint}</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile menu overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm menu-backdrop-in flex items-center justify-center"
          style={UI_FONT}
        >
          <div className="flex flex-col items-center gap-7">
            {navLinks.map((link, i) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault()
                  setMenuOpen(false)
                  go(link.href)
                }}
                className="text-white text-3xl menu-link-in font-serif"
                style={{ animationDelay: `${100 + i * 50}ms` }}
              >
                {link.label}
              </a>
            ))}
            <a
              href={workbenchHref}
              onClick={(e) => {
                e.preventDefault()
                setMenuOpen(false)
                go(workbenchHref)
              }}
              className={
                hasPortfolioBackend
                  ? 'bg-white text-black rounded-full px-8 py-3 text-base font-medium menu-btn-in mt-3'
                  : 'text-white text-3xl menu-link-in font-serif'
              }
              style={{ animationDelay: hasPortfolioBackend ? '350ms' : '100ms' }}
            >
              {hasPortfolioBackend ? '进入工作台 ⚡' : '进入控制台 →'}
            </a>
          </div>
        </div>
      )}

      {/* 全站页面转场遮罩：进入时淡出，点击导航时淡入 */}
      <div
        aria-hidden
        className={`page-transition ${pageIn || navLeaving ? 'page-transition-on' : ''}`}
      />
    </section>
  )
}

export default Home
