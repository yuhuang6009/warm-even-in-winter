import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  FlaskConical,
  Images,
  LayoutDashboard,
  NotebookPen,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react'

import summerBg from '../assets/summer.jpg'
import PhotoManager from '../components/PhotoManager'
import GlassIcons from '../components/GlassIcons'
import { GLASS_CREDIT_ITEMS } from '../data/credits'

import './console.css'

const UI_FONT = { fontFamily: "'system-ui', sans-serif" }

type Tab = 'dashboard' | 'settings'
type NavItem = {
  id: Tab | 'skills' | 'photos' | 'diary' | 'lab'
  label: string
  icon: typeof LayoutDashboard
}

const NAV: NavItem[] = [
  { id: 'dashboard', label: '仪表盘', icon: LayoutDashboard },
  { id: 'skills', label: '我的Skills', icon: Package },
  { id: 'photos', label: '照片墙', icon: Images },
  { id: 'diary', label: '日记', icon: NotebookPen },
  { id: 'lab', label: 'AI 实验室', icon: FlaskConical },
  { id: 'settings', label: '设置', icon: Settings },
]

function Console() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>(() =>
    searchParams.get('tab') === 'settings' ? 'settings' : 'dashboard',
  )
  const [menuOpen, setMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('lumora.console.sidebar') === 'collapsed',
  )
  const email = localStorage.getItem('lumora.user') || '访客'
  // 进入控制台时首屏遮罩淡出
  const [pageIn, setPageIn] = useState(true)
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 639px)').matches)

  useEffect(() => {
    localStorage.setItem('lumora.console.sidebar', sidebarCollapsed ? 'collapsed' : 'expanded')
  }, [sidebarCollapsed])
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = () => setCompact(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setPageIn(false))
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  const logout = () => {
    localStorage.removeItem('lumora.user')
    navigate('/')
  }

  const switchTab = (t: NavItem['id']) => {
    if (t === 'skills' || t === 'photos' || t === 'diary' || t === 'lab') {
      setMenuOpen(false)
      navigate(`/${t}`)
      return
    }
    setTab(t)
    setMenuOpen(false)
  }

  return (
    <section className="relative w-full h-screen overflow-hidden bg-black">
      {/* 全屏背景图：夏日重现 */}
      <img
        src={summerBg}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover"
      />
      {/* 轻微暗化，让玻璃文字更清晰但依然透图 */}
      <div className="absolute inset-0 bg-black/15" />

      {/* 内容层 */}
      <div className="relative z-[2] flex flex-col h-full">
        {/* 顶栏 */}
        <header
          className="flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-6"
          style={UI_FONT}
        >
          <span className="glass-text font-serif italic text-lg sm:text-xl text-white whitespace-nowrap">
            🌙 冬だが暖かい · 控制台
          </span>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('lumora:command-open'))}
              className="liquid-glass rounded-full px-3 sm:px-4 py-2 text-xs sm:text-sm text-white/75 hover:text-white flex items-center gap-2 transition-colors"
              aria-label="打开命令面板"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">搜索</span>
              <kbd className="console-kbd hidden md:inline-flex">⌘K</kbd>
            </button>
            <span className="hidden sm:inline-block liquid-glass rounded-full px-4 py-2 text-xs sm:text-sm text-white/90 max-w-[140px] sm:max-w-[220px] truncate">
              {email}
            </span>
            <button
              onClick={logout}
              className="liquid-glass rounded-full px-4 py-2 text-xs sm:text-sm text-white/90 hover:text-white flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">登出</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex min-h-0 mt-4 sm:mt-6">
          {/* 左侧导航（桌面） */}
          <aside className="hidden md:flex items-start pl-6 sm:pl-8 pr-4">
            <nav
              className={`console-nav liquid-glass rounded-2xl p-2 flex flex-col gap-1${
                sidebarCollapsed ? ' is-collapsed' : ''
              }`}
            >
              <button
                type="button"
                className="console-nav__toggle"
                onClick={() => setSidebarCollapsed((value) => !value)}
                aria-label={sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
                title={sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
              {NAV.map((item) => {
                const Icon = item.icon
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => switchTab(item.id)}
                    data-label={item.label}
                    aria-label={sidebarCollapsed ? item.label : undefined}
                    className={`console-nav__item flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all ${
                      active
                        ? 'bg-white text-black font-medium'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="console-nav__label">{item.label}</span>
                  </button>
                )
              })}
            </nav>
          </aside>

          {/* 移动端导航按钮 */}
          <button
            className="md:hidden liquid-glass rounded-full w-10 h-10 flex items-center justify-center ml-5 shrink-0"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="导航"
          >
            {menuOpen ? (
              <X className="w-5 h-5 text-white" />
            ) : (
              <Menu className="w-5 h-5 text-white" />
            )}
          </button>

          {/* 主内容区 */}
          <main className="flex-1 min-w-0 h-full px-5 sm:px-8 pb-6">
            {tab === 'dashboard' && (
              <div className="h-full flex flex-col items-center text-center">
                <div className="flex-1 flex items-center justify-center w-full min-h-0">
                  <h2
                    className="glass-text font-serif font-normal text-4xl sm:text-5xl md:text-6xl text-white leading-tight"
                    style={{ textShadow: '0 2px 32px rgba(0,0,0,0.45)' }}
                  >
                    おかえり，{email}
                  </h2>
                </div>
                <div className="pb-2 shrink-0" style={UI_FONT}>
                  <GlassIcons
                    items={GLASS_CREDIT_ITEMS}
                    size={compact ? 44 : 52}
                    gap={compact ? 22 : 30}
                    columns={4}
                    labels="always"
                    hover="lift"
                  />
                </div>
              </div>
            )}

            {tab === 'settings' && <PhotoManager />}
          </main>
        </div>
      </div>

      {/* 移动端导航抽屉 */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm menu-backdrop-in flex items-center justify-center md:hidden"
          style={UI_FONT}
        >
          <div className="flex flex-col items-center gap-6">
            {NAV.map((item, i) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  onClick={() => switchTab(item.id)}
                  className={`menu-link-in flex items-center gap-3 text-2xl ${
                    tab === item.id ? 'text-white' : 'text-white/60'
                  }`}
                  style={{ animationDelay: `${100 + i * 50}ms` }}
                >
                  <Icon className="w-6 h-6" />
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 页面转场遮罩：进入时淡出 */}
      <div aria-hidden className={`page-transition ${pageIn ? 'page-transition-on' : ''}`} />
    </section>
  )
}

export default Console
