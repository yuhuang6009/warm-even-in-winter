import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Grid3x3, ImageOff, Loader2, Rows3, Settings2 } from 'lucide-react'

import summerBg from '../assets/summer.jpg'
import DriftWall from '../components/DriftWall'
import GridMotion from '../components/GridMotion'
import { usePhotos } from '../hooks/usePhotos'
import { mediaUrl } from '../lib/backend'
import { buildWallItems } from '../lib/photos'

import './photos.css'

const UI_FONT = { fontFamily: "'system-ui', sans-serif" }

type WallStyle = 'drift' | 'grid'

const WALL_STYLE_KEY = 'lumora.photos.wallStyle'

const WALL_TEXT: Record<WallStyle, { sub: string; foot: string }> = {
  drift: {
    sub: '悬停照片查看细节 · 移动鼠标改变视角',
    foot: '悬停照片查看细节 · 悬停列自动减速 · 鼠标移动改变视角',
  },
  grid: {
    sub: '移动鼠标点亮照片 · 相邻行反向漂移',
    foot: '鼠标移动点亮照片 · 相邻行反向漂移 · 两侧逐渐淡出',
  },
}

function readWallStyle(): WallStyle {
  try {
    return localStorage.getItem(WALL_STYLE_KEY) === 'grid' ? 'grid' : 'drift'
  } catch {
    return 'drift'
  }
}

function Photos() {
  const navigate = useNavigate()
  const { state, source, error } = usePhotos()
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth,
  )
  const [wallStyle, setWallStyle] = useState<WallStyle>(readWallStyle)

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(WALL_STYLE_KEY, wallStyle)
    } catch {
      // 隐私模式下 localStorage 不可写，保持当前样式即可
    }
  }, [wallStyle])

  const wallItems = useMemo(() => (state ? buildWallItems(state) : []), [state])
  const gridItems = useMemo(
    () => (state ? state.photos.map((photo) => ({ src: mediaUrl(photo.url), alt: photo.title })) : []),
    [state],
  )

  const wallColumns =
    viewportWidth < 640 ? 3 : viewportWidth < 1024 ? 4 : viewportWidth < 1440 ? 5 : 6
  const wallTileWidth =
    viewportWidth < 640 ? 108 : viewportWidth < 1024 ? 150 : viewportWidth < 1440 ? 190 : 200
  const wallTileHeight = Math.round(wallTileWidth * 0.66)
  const wallGap = viewportWidth < 640 ? 10 : 16

  const gridRows = viewportWidth < 640 ? 4 : 5
  const gridAspect = viewportWidth < 640 ? 0.86 : 1.15
  const gridGap = viewportWidth < 640 ? 10 : 16
  const gridTilt = viewportWidth < 640 ? 0 : 6

  const countLabel = state
    ? `${state.photos.length} 张 · ${state.rounds} 轮`
    : source === 'loading'
      ? '读取中…'
      : '0 张'

  return (
    <section className="photos-page">
      <img src={summerBg} alt="" draggable={false} className="photos-bg" />
      <div className="photos-vignette" aria-hidden="true" />
      <div className="photos-glow photos-glow--a" aria-hidden="true" />
      <div className="photos-glow photos-glow--b" aria-hidden="true" />

      <header className="photos-head">
        <button type="button" className="photos-back" onClick={() => navigate('/console')}>
          <ArrowLeft className="w-4 h-4" />
          返回控制台
        </button>
        <div className="photos-heading">
          <div>
            <h1 className="photos-title">照片墙</h1>
            <p className="photos-sub" style={UI_FONT}>
              {WALL_TEXT[wallStyle].sub}
            </p>
          </div>
          <div className="photos-heading-meta">
            <div className="photos-style-switch" role="group" aria-label="照片墙样式" style={UI_FONT}>
              <button
                type="button"
                className={wallStyle === 'drift' ? 'is-active' : ''}
                aria-pressed={wallStyle === 'drift'}
                onClick={() => setWallStyle('drift')}
              >
                <Rows3 className="w-3.5 h-3.5" />
                漂移墙
              </button>
              <button
                type="button"
                className={wallStyle === 'grid' ? 'is-active' : ''}
                aria-pressed={wallStyle === 'grid'}
                onClick={() => setWallStyle('grid')}
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                网格
              </button>
            </div>
            <div className="photos-meta-row">
              {source === 'fallback' && (
                <span
                  className="photos-mode"
                  style={UI_FONT}
                  title={error ?? '未连接本地照片服务，当前显示内置照片'}
                >
                  内置照片
                </span>
              )}
              <span className="liquid-glass photos-count" style={UI_FONT}>
                {countLabel}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="photos-stage">
        {source === 'loading' && !state && (
          <div className="photos-state" style={UI_FONT}>
            <Loader2 className="w-6 h-6 animate-spin" />
            <p>正在读取照片…</p>
          </div>
        )}

        {state && wallItems.length === 0 && (
          <div className="photos-state photos-state--empty" style={UI_FONT}>
            <ImageOff className="w-7 h-7" />
            <h2>还没有照片</h2>
            <p>去控制台的设置页添加第一张照片吧。</p>
            <button
              type="button"
              className="photos-state__button"
              onClick={() => navigate('/console?tab=settings')}
            >
              <Settings2 className="w-4 h-4" />
              去添加照片
            </button>
          </div>
        )}

        {state && wallItems.length > 0 && (
          <div className="photos-wall">
            {wallStyle === 'drift' ? (
              <DriftWall
                items={wallItems}
                columns={wallColumns}
                tileWidth={wallTileWidth}
                tileHeight={wallTileHeight}
                gap={wallGap}
                radius={14}
                tilt={12}
                turn={-10}
                perspective={1400}
                depth={100}
                speed={24}
                direction="up"
                variance={0.45}
                parallax={0.55}
                lift={52}
                fade={0.55}
                dim={0.8}
                overlayColor="#05070d"
                overlayOpacity={0.2}
              />
            ) : (
              <GridMotion
                items={gridItems}
                rows={gridRows}
                aspectRatio={gridAspect}
                gap={gridGap}
                radius={14}
                angle={-10}
                tilt={gridTilt}
                speed={22}
                direction="alternate"
                parallax={0.5}
                spotlight={0.7}
                dim={0.35}
                grayscale={false}
                fade={0.6}
                tileColor="#0b0f18"
                textColor="rgba(255, 255, 255, 0.75)"
                theme="dark"
              />
            )}
          </div>
        )}
      </div>

      <footer className="photos-foot" style={UI_FONT}>
        <span>{WALL_TEXT[wallStyle].foot}</span>
        <span className="photos-foot__brand">冬だが暖かい</span>
      </footer>
    </section>
  )
}

export default Photos
