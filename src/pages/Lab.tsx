import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Code2,
  FlaskConical,
  Loader2,
  MonitorPlay,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { toast } from 'sonner'

import { apiUrl } from '../lib/backend'

import './lab.css'

const SAMPLE_CODE = `import manimgx as m


class LabScene(m.Scene):
    def construct(self):
        title = m.Text("AI Lab · ManimGX", font_size=64).to_edge(m.UP, buff=1.0)
        subtitle = m.Text("本地 Python 动画实验台", font_size=30)
        subtitle.next_to(title, m.DOWN, buff=0.4)
        circle = m.Circle(radius=1.1, color=m.BLUE)
        square = m.Square(side_length=2.1, color=m.YELLOW)
        shapes = m.VGroup(circle, square).arrange(m.RIGHT, buff=1.2)
        shapes.shift(m.DOWN * 1.2)

        self.play(m.Write(title), run_time=1)
        self.play(m.FadeIn(subtitle, shift=m.UP * 0.2), run_time=0.6)
        self.play(m.Create(shapes), run_time=1.2)
        self.play(m.Transform(circle, square), run_time=1)
        self.wait(1)
`

const DEMO_VIDEO = `${import.meta.env.BASE_URL}lab/manimgx-demo.mp4`
const DEMO_POSTER = `${import.meta.env.BASE_URL}lab/manimgx-demo.jpg`

const EXAMPLES = [
  { id: 'base', label: '基础示例', file: null },
  { id: 'unit-circle', label: '单位圆与正弦', file: 'unit_circle.py' },
  { id: 'riemann-sums', label: '黎曼和', file: 'riemann_sums.py' },
  { id: 'pythagoras', label: '勾股定理', file: 'pythagoras.py' },
  { id: 'fourier-pi', label: '傅里叶画 π', file: 'fourier_pi.py' },
  { id: 'lorenz', label: '洛伦兹吸引子', file: 'lorenz_attractor.py' },
] as const

const RESOURCES = [
  {
    title: 'awesome-llm-apps',
    desc: '100+ 可运行的 Agent / RAG / MCP 示例，Apache-2.0',
    href: 'https://github.com/Shubhamsaboo/awesome-llm-apps',
    icon: Code2,
  },
  {
    title: 'ManimGX',
    desc: 'Manim API 的 Rust / WebGPU 动画引擎，MIT',
    href: 'https://github.com/academa-labs/manimgx',
    icon: Sparkles,
  },
  {
    title: 'Unwind AI',
    desc: 'AI Builder 的每日 / 每周通讯与教程',
    href: 'https://www.theunwindai.com',
    icon: BookOpen,
  },
]

type LabStatus = 'checking' | 'ready' | 'offline'

function Lab() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<LabStatus>('checking')
  const [code, setCode] = useState(() => localStorage.getItem('lumora.lab.code') ?? SAMPLE_CODE)
  const [exampleId, setExampleId] = useState(
    () => localStorage.getItem('lumora.lab.example') ?? 'base',
  )
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const objectUrlRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(apiUrl('/api/lab/status'))
      .then(async (response) => {
        if (!response.ok) throw new Error('unavailable')
        const data = (await response.json()) as { available?: unknown }
        if (!cancelled) setStatus(data.available === true ? 'ready' : 'offline')
      })
      .catch(() => {
        if (!cancelled) setStatus('offline')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    localStorage.setItem('lumora.lab.code', code)
  }, [code])

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [],
  )

  const run = async () => {
    if (running || status !== 'ready') return
    setRunning(true)
    setError(null)
    setElapsed(0)
    const started = performance.now()
    const timer = window.setInterval(() => setElapsed((performance.now() - started) / 1000), 100)
    try {
      const response = await fetch(apiUrl('/api/lab/render'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      if (!response.ok) {
        const text = await response.text()
        let detail = text
        try {
          const data = JSON.parse(text) as { detail?: unknown }
          if (typeof data.detail === 'string') detail = data.detail
        } catch {
          // 保留原始文本
        }
        throw new Error(detail || `渲染失败（${response.status}）`)
      }
      const blob = await response.blob()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      const url = URL.createObjectURL(blob)
      objectUrlRef.current = url
      setVideoUrl(url)
      toast.success(`渲染完成 · ${((performance.now() - started) / 1000).toFixed(1)}s`)
    } catch (err) {
      const message = err instanceof Error ? err.message : '渲染失败'
      setError(message)
      toast.error('渲染失败，请查看输出面板')
    } finally {
      window.clearInterval(timer)
      setRunning(false)
    }
  }

  const insertTab = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      void run()
      return
    }
    if (event.key !== 'Tab') return
    event.preventDefault()
    const element = event.currentTarget
    const start = element.selectionStart
    const end = element.selectionEnd
    setCode((value) => `${value.slice(0, start)}    ${value.slice(end)}`)
    requestAnimationFrame(() => {
      element.selectionStart = start + 4
      element.selectionEnd = start + 4
    })
  }

  const loadExample = async (id: string) => {
    const example = EXAMPLES.find((item) => item.id === id)
    if (!example) return
    setExampleId(id)
    localStorage.setItem('lumora.lab.example', id)
    setError(null)
    if (!example.file) {
      setCode(SAMPLE_CODE)
      toast.success('已载入基础示例')
      return
    }
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}lab/examples/${example.file}`)
      if (!response.ok) throw new Error('not found')
      setCode(await response.text())
      toast.success(`已载入「${example.label}」`)
    } catch {
      toast.error('示例加载失败，请检查 public/lab/examples')
    }
  }

  return (
    <section className="lab-page">
      <header className="lab-head">
        <button type="button" className="lab-back" onClick={() => navigate('/console')}>
          <ArrowLeft className="w-4 h-4" />
          返回控制台
        </button>
        <div className="lab-heading">
          <h1 className="lab-title">
            <FlaskConical className="w-6 h-6" />
            AI Lab
          </h1>
          <p className="lab-sub">把 Python 动画跑在自己的机器上；线上只展示预渲染结果。</p>
        </div>
        <span className={`lab-state lab-state--${status}`}>
          {status === 'checking' ? '检测本地渲染器…' : status === 'ready' ? '本地渲染器就绪' : '在线展示模式'}
        </span>
      </header>

      <div className="lab-grid">
        <article className="lab-panel lab-editor">
          <div className="lab-panel__head">
            <span className="lab-panel__title">
              <Terminal className="w-4 h-4" />
              scene.py
            </span>
            <div className="lab-panel__actions">
              <select
                className="lab-select"
                value={exampleId}
                onChange={(event) => void loadExample(event.target.value)}
                aria-label="选择示例"
              >
                {EXAMPLES.map((example) => (
                  <option key={example.id} value={example.id}>
                    {example.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="lab-ghost"
                onClick={() => void loadExample(exampleId)}
                title="重置当前示例"
                aria-label="重置当前示例"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置
              </button>
              <button
                type="button"
                className="lab-run"
                onClick={() => void run()}
                disabled={running || status !== 'ready'}
                title={status === 'ready' ? '运行并渲染（Ctrl/⌘ + Enter）' : '仅本地 FastAPI 运行时可用'}
              >
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                {running ? `渲染中 ${elapsed.toFixed(1)}s` : '运行渲染'}
              </button>
            </div>
          </div>
          <textarea
            ref={editorRef}
            className="lab-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={insertTab}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            aria-label="ManimGX Python 代码"
          />
          <div className="lab-panel__foot">
            <span>Ctrl/⌘ + Enter 运行 · Tab 缩进</span>
            <span>{code.length.toLocaleString()} 字符</span>
          </div>
          {status === 'offline' && (
            <p className="lab-note-inline">
              当前为线上展示模式；启动本地 FastAPI 并安装 <code>lab-manimgx</code> 后即可运行。
            </p>
          )}
        </article>

        <article className="lab-panel lab-preview">
          <div className="lab-panel__head">
            <span className="lab-panel__title">
              <MonitorPlay className="w-4 h-4" />
              {videoUrl ? '本次渲染' : '预渲染示例'}
            </span>
            <span className="lab-meta">1920 × 1080 · 60 fps</span>
          </div>
          <div className="lab-stage">
            <video
              key={videoUrl ?? 'demo'}
              className="lab-video"
              src={videoUrl ?? DEMO_VIDEO}
              poster={videoUrl ? undefined : DEMO_POSTER}
              controls
              autoPlay
              muted
              loop
              playsInline
            />
          </div>
          <div className="lab-panel__foot lab-panel__foot--stack">
            <span>示例用 ManimGX 在本机渲染，中文显示正常。</span>
            {running && <span>正在启动 Python 进程，首次执行可能需要几秒…</span>}
          </div>
          {error && <pre className="lab-error">{error}</pre>}
        </article>
      </div>

      <p className="lab-security">
        本地渲染会在你的机器上执行编辑器中的 Python 代码，请只运行你信任的片段。
      </p>

      <section className="lab-resources">
        <div className="lab-resources__head">
          <h2>灵感来源</h2>
          <span>精选资源，不在线上执行第三方代码。</span>
        </div>
        <div className="lab-resource-grid">
          {RESOURCES.map((resource) => {
            const Icon = resource.icon
            return (
              <a
                key={resource.title}
                className="lab-resource"
                href={resource.href}
                target="_blank"
                rel="noreferrer"
              >
                <span className="lab-resource__icon">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="lab-resource__body">
                  <strong>{resource.title}</strong>
                  <span>{resource.desc}</span>
                </span>
              </a>
            )
          })}
        </div>
      </section>
    </section>
  )
}

export default Lab
