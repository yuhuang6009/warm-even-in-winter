import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Download,
  FileUp,
  Keyboard,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Plus,
  Shuffle,
  Trash2,
} from 'lucide-react'

import BlurText from '../components/BlurText'
import ShinyText from '../components/ShinyText'

import Particles from '../components/Particles'
import {
  DIARY_MOODS,
  DIARY_TAGS,
  createEntry,
  dateKey,
  dayStreak,
  deleteEntry,
  downloadJson,
  entryChars,
  exportEntries,
  importEntries,
  listEntries,
  saveEntry,
  sortEntries,
} from '../lib/diary'
import type { DiaryEntry } from '../lib/diary'

import './diary.css'

const UI_FONT = { fontFamily: "'system-ui', sans-serif" }

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved'

function formatDay(date: string): string {
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  const monthDay = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(parsed)
  const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(parsed)
  return `${monthDay} · ${weekday}`
}

function moodLabel(id: string | null): string | null {
  return DIARY_MOODS.find((mood) => mood.id === id)?.label ?? null
}

function previewOf(entry: DiaryEntry): string {
  const line = entry.body.trim().split('\n').find((row) => row.trim())
  return line ? line.trim().slice(0, 46) : '还没有内容'
}

function Diary() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [draft, setDraft] = useState<DiaryEntry | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [mobileEditing, setMobileEditing] = useState(false)
  const [focusMode, setFocusMode] = useState(
    () => localStorage.getItem('lumora.diary.focus') === '1',
  )
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [typing, setTyping] = useState({ chars: 0, cpm: 0, ready: false })
  const [reduceMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  )

  const draftRef = useRef<DiaryEntry | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const typingRef = useRef({ entryId: '', lastAt: 0, chars: 0, activeMs: 0 })
  const handledNewParam = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listEntries()
      .then((rows) => {
        if (cancelled) return
        setEntries(rows)
        if (rows.length) {
          draftRef.current = rows[0]
          setDraft(rows[0])
        }
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(error instanceof Error ? error.message : '读取日记失败')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const el = bodyRef.current
    const sheet = sheetRef.current
    if (!el || !sheet || el.offsetParent === null) return
    const pinned =
      document.activeElement === el &&
      sheet.scrollHeight - sheet.scrollTop - sheet.clientHeight < 48
    if (el.scrollHeight > el.clientHeight) {
      // 内容变多：直接增高，避免先收起再测量导致滚动位置回到顶部
      el.style.height = `${el.scrollHeight}px`
      if (pinned) sheet.scrollTop = sheet.scrollHeight
      return
    }
    // 内容可能变短：收起后才能量出真实高度
    const prevTop = sheet.scrollTop
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight, 260)}px`
    sheet.scrollTop = pinned ? sheet.scrollHeight : prevTop
  }, [draft?.id, draft?.body, mobileEditing])

  useEffect(() => {
    if (sheetRef.current) sheetRef.current.scrollTop = 0
  }, [draft?.id])

  useEffect(() => {
    localStorage.setItem('lumora.diary.focus', focusMode ? '1' : '0')
  }, [focusMode])

  useEffect(() => {
    typingRef.current = { entryId: draft?.id ?? '', lastAt: 0, chars: 0, activeMs: 0 }
    setTyping({ chars: 0, cpm: 0, ready: false })
  }, [draft?.id])

  useEffect(() => {
    if (!focusMode) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) setFocusMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusMode])

  useEffect(
    () => () => {
      if (saveTimer.current !== undefined) window.clearTimeout(saveTimer.current)
    },
    [],
  )

  const flush = useCallback(async () => {
    const current = draftRef.current
    if (!current) return
    if (!current.title.trim() && !current.body.trim()) return
    setStatus('saving')
    const saved = { ...current, updatedAt: Date.now() }
    try {
      await saveEntry(saved)
      setEntries((prev) => sortEntries([saved, ...prev.filter((entry) => entry.id !== saved.id)]))
      setSavedAt(Date.now())
      setStatus('saved')
    } catch (error) {
      setStatus('dirty')
      toast.error(error instanceof Error ? error.message : '保存失败')
    }
  }, [])

  const updateDraft = useCallback(
    (patch: Partial<DiaryEntry>) => {
      const current = draftRef.current
      if (!current) return
      if (typeof patch.body === 'string' && patch.body !== current.body) {
        const added = patch.body.length - current.body.length
        if (added > 0) {
          const now = performance.now()
          const session = typingRef.current
          if (session.entryId !== current.id) {
            typingRef.current = { entryId: current.id, lastAt: 0, chars: 0, activeMs: 0 }
          }
          const tracking = typingRef.current
          if (tracking.lastAt && now - tracking.lastAt < 4000) {
            tracking.activeMs += now - tracking.lastAt
          }
          tracking.lastAt = now
          tracking.chars += added
          const cpm = Math.round(tracking.chars / (Math.max(tracking.activeMs, 2500) / 60000))
          setTyping({ chars: tracking.chars, cpm, ready: tracking.activeMs >= 2500 })
        }
      }
      const next = { ...current, ...patch }
      draftRef.current = next
      setDraft(next)
      setStatus('dirty')
      if (saveTimer.current !== undefined) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        saveTimer.current = undefined
        void flush()
      }, 700)
    },
    [flush],
  )

  const openEntry = useCallback(
    (entry: DiaryEntry) => {
      if (saveTimer.current !== undefined) {
        window.clearTimeout(saveTimer.current)
        saveTimer.current = undefined
      }
      void flush()
      draftRef.current = entry
      setDraft(entry)
      setStatus('saved')
      setSavedAt(entry.updatedAt)
      setMobileEditing(true)
    },
    [flush],
  )

  const startNew = useCallback(() => {
    if (saveTimer.current !== undefined) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = undefined
    }
    void flush()
    const entry = createEntry()
    draftRef.current = entry
    setDraft(entry)
    setTagFilter(null)
    setStatus('idle')
    setSavedAt(null)
    setMobileEditing(true)
    window.setTimeout(() => bodyRef.current?.focus(), 30)
  }, [flush])

  useEffect(() => {
    if (loading) return
    const flag = searchParams.get('new')
    if (flag === '1' && handledNewParam.current !== '1') {
      handledNewParam.current = '1'
      startNew()
      setSearchParams({}, { replace: true })
      return
    }
    if (flag !== '1') handledNewParam.current = null
  }, [loading, searchParams, setSearchParams, startNew])

  const toggleFocus = useCallback(() => {
    const next = !focusMode
    setFocusMode(next)
    if (next) window.setTimeout(() => bodyRef.current?.focus(), 80)
  }, [focusMode])

  const visibleEntries = useMemo(
    () => (tagFilter ? entries.filter((entry) => entry.tags.includes(tagFilter)) : entries),
    [entries, tagFilter],
  )

  const handleDelete = useCallback(async () => {
    const current = draftRef.current
    if (!current) return
    try {
      await deleteEntry(current.id)
      const rows = await listEntries()
      setEntries(rows)
      const next = rows[0] ?? null
      draftRef.current = next
      setDraft(next)
      setStatus('idle')
      setSavedAt(null)
      if (!next) setMobileEditing(false)
      toast.success('日记已删除', {
        description: current.title.trim() || '未命名日记',
        duration: 8000,
        action: {
          label: '撤销',
          onClick: () => {
            void (async () => {
              try {
                await saveEntry(current)
                const restored = await listEntries()
                setEntries(restored)
                draftRef.current = current
                setDraft(current)
                setStatus('saved')
                setSavedAt(Date.now())
                toast.success('已恢复')
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '恢复失败')
              }
            })()
          },
        },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败')
    }
  }, [])

  const reviewRandom = useCallback(() => {
    const pool = visibleEntries.filter((entry) => entry.id !== draftRef.current?.id)
    const list = pool.length ? pool : visibleEntries
    if (!list.length) return
    openEntry(list[Math.floor(Math.random() * list.length)])
  }, [visibleEntries, openEntry])

  const handleExport = useCallback(async () => {
    await flush()
    try {
      const rows = await listEntries()
      downloadJson(`lumora-diary-${dateKey()}.json`, exportEntries(rows))
      toast.success(`已导出 ${rows.length} 篇日记`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出失败')
    }
  }, [flush])

  const handleImport = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
      try {
        const result = await importEntries(await file.text())
        const rows = await listEntries()
        setEntries(rows)
        if (!draftRef.current && rows.length) {
          draftRef.current = rows[0]
          setDraft(rows[0])
        }
        toast.success(
          `导入完成：新增 ${result.added} 篇，更新 ${result.updated} 篇${
            result.skipped ? `，跳过 ${result.skipped} 条` : ''
          }`,
        )
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '导入失败')
      }
    },
    [],
  )

  const stats = useMemo(() => {
    const today = dateKey()
    const todayChars = entries
      .filter((entry) => entry.date === today)
      .reduce((sum, entry) => sum + entryChars(entry.body), 0)
    return {
      count: entries.length,
      todayChars,
      streak: dayStreak(entries),
    }
  }, [entries])

  const statusText = !draft
    ? ''
    : status === 'saving'
      ? '保存中…'
      : status === 'dirty'
        ? '未保存'
        : savedAt
          ? `已保存 · ${new Intl.DateTimeFormat('zh-CN', {
              hour: '2-digit',
              minute: '2-digit',
            }).format(savedAt)}`
          : '未保存'

  return (
    <section
      className={`diary-page${mobileEditing ? ' is-editing' : ''}${focusMode ? ' is-focus' : ''}`}
    >
      <div className="diary-sky" aria-hidden="true" />
      <div className="diary-stars" aria-hidden="true">
        <Particles
          particleCount={1400}
          particleSpread={22}
          speed={0.1}
          particleColors={['#ffffff', '#cfe6ff', '#d8ccff']}
          moveParticlesOnHover
          particleHoverFactor={0.6}
          alphaParticles
          particleBaseSize={130}
          sizeRandomness={0.8}
          cameraDistance={22}
          glow={0.8}
          twinkle={0.7}
          depthOfField={0.8}
          connections
          connectionDistance={80}
          hoverEffect="parallax"
          hoverRadius={160}
          clickBurst
          drift="forward"
          driftSpeed={0.25}
          variation={0.4}
          intro
          opacity={0.9}
        />
      </div>

      <header className="diary-head">
        <button type="button" className="diary-back" onClick={() => navigate('/console')}>
          <ArrowLeft className="w-4 h-4" />
          返回控制台
        </button>
        <div className="diary-head__copy">
          <h1 className="diary-title">
            <ShinyText
              text="日记"
              color="#f5f8ff"
              shineColor="#9ad7ff"
              speed={5}
              delay={2}
              glow={0.25}
            />
          </h1>
          <p className="diary-sub" style={UI_FONT}>
            写下来，才会记得更久
          </p>
        </div>
        <div className="diary-stats" style={UI_FONT}>
          <span>{stats.count} 篇</span>
          <span>连续 {stats.streak} 天</span>
          <span>今日 {stats.todayChars} 字</span>
        </div>
      </header>

      {focusMode && (
        <button
          type="button"
          className="diary-focus-exit"
          onClick={toggleFocus}
          style={UI_FONT}
        >
          <Minimize2 className="w-4 h-4" />
          退出专注
          <span className="diary-focus-exit__hint">Esc</span>
        </button>
      )}

      <div className="diary-body">
        <aside className="diary-list">
          <div className="diary-list__head">
            <button type="button" className="diary-primary" onClick={startNew} style={UI_FONT}>
              <Plus className="w-4 h-4" />
              写今天
            </button>
            <button
              type="button"
              className="diary-icon"
              onClick={reviewRandom}
              title="随机复习一篇"
              aria-label="随机复习一篇"
              disabled={!visibleEntries.length}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="diary-icon"
              onClick={() => void handleExport()}
              title="导出备份"
              aria-label="导出备份"
              disabled={!entries.length}
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="diary-icon"
              onClick={() => fileRef.current?.click()}
              title="导入备份"
              aria-label="导入备份"
            >
              <FileUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="diary-icon"
              onClick={toggleFocus}
              title="专注模式"
              aria-label="专注模式"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <div className="diary-filters" role="group" aria-label="按标签筛选" style={UI_FONT}>
            <button
              type="button"
              className={`diary-filter${tagFilter === null ? ' is-on' : ''}`}
              aria-pressed={tagFilter === null}
              onClick={() => setTagFilter(null)}
            >
              全部
            </button>
            {DIARY_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`diary-filter${tagFilter === tag ? ' is-on' : ''}`}
                aria-pressed={tagFilter === tag}
                onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="diary-list__scroll">
            {loading && (
              <div className="diary-hint" style={UI_FONT}>
                <Loader2 className="w-4 h-4 animate-spin" />
                正在读取…
              </div>
            )}
            {loadError && (
              <div className="diary-hint diary-hint--error" style={UI_FONT}>
                {loadError}
              </div>
            )}
            {!loading && !loadError && entries.length === 0 && (
              <div className="diary-hint" style={UI_FONT}>
                还没有日记，点「写今天」开始。
              </div>
            )}
            {!loading && !loadError && entries.length > 0 && visibleEntries.length === 0 && (
              <div className="diary-hint" style={UI_FONT}>
                「{tagFilter}」标签下还没有日记。
              </div>
            )}
            {visibleEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`diary-card${entry.id === draft?.id ? ' is-active' : ''}`}
                onClick={() => openEntry(entry)}
              >
                <span className="diary-card__date" style={UI_FONT}>
                  {formatDay(entry.date)}
                  {moodLabel(entry.mood) && <em>{moodLabel(entry.mood)}</em>}
                </span>
                <span className="diary-card__title">{entry.title.trim() || '无标题'}</span>
                <span className="diary-card__preview" style={UI_FONT}>
                  {previewOf(entry)}
                </span>
                {entry.tags.length > 0 && (
                  <span className="diary-card__tags" style={UI_FONT}>
                    {entry.tags.map((tag) => (
                      <i key={tag}>{tag}</i>
                    ))}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        <main className="diary-editor">
          {!draft ? (
            <div className="diary-empty" style={UI_FONT}>
              <NotebookPen className="w-7 h-7" />
              {reduceMotion ? (
                <h2 className="diary-empty__title">今天想记点什么？</h2>
              ) : (
                <BlurText
                  text="今天想记点什么？"
                  animateBy="letters"
                  delay={40}
                  stepDuration={0.3}
                  blur={8}
                  distance={18}
                  className="diary-empty__title"
                />
              )}
              <p>学到的算法、卡住的题目、做成的小事，都值得写下来。</p>
              <button type="button" className="diary-primary" onClick={startNew}>
                <Plus className="w-4 h-4" />
                写今天
              </button>
            </div>
          ) : (
            <div className="diary-sheet" ref={sheetRef} key={draft.id}>
              <div className="diary-sheet__bar">
                <button
                  type="button"
                  className="diary-icon diary-icon--back"
                  onClick={() => setMobileEditing(false)}
                  aria-label="返回列表"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  className="diary-date"
                  value={draft.date}
                  onChange={(event) => updateDraft({ date: event.target.value || dateKey() })}
                  style={UI_FONT}
                  aria-label="日期"
                />
                <span className={`diary-status diary-status--${status}`} style={UI_FONT}>
                  {statusText}
                </span>
                <span className="diary-count" style={UI_FONT}>
                  {entryChars(draft.body)} 字
                </span>
                <button
                  type="button"
                  className="diary-icon diary-icon--danger"
                  onClick={() => void handleDelete()}
                  title="删除这篇"
                  aria-label="删除这篇"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <input
                className="diary-input-title"
                value={draft.title}
                onChange={(event) => updateDraft({ title: event.target.value })}
                placeholder="今天学了什么？"
                aria-label="标题"
              />

              <div className="diary-moods" role="group" aria-label="心情" style={UI_FONT}>
                {DIARY_MOODS.map((mood) => (
                  <button
                    key={mood.id}
                    type="button"
                    className={`diary-chip${draft.mood === mood.id ? ' is-on' : ''}`}
                    aria-pressed={draft.mood === mood.id}
                    onClick={() =>
                      updateDraft({ mood: draft.mood === mood.id ? null : mood.id })
                    }
                  >
                    {mood.label}
                  </button>
                ))}
              </div>

              <textarea
                ref={bodyRef}
                className="diary-input-body"
                value={draft.body}
                onChange={(event) => updateDraft({ body: event.target.value })}
                placeholder={'慢慢写，不用组织得很完美。\n\n今天学了：\n卡住的地方：\n明天想试：'}
                spellCheck={false}
                aria-label="正文"
              />

              <div className="diary-foot">
                {typing.ready && (
                  <div className="diary-typing" style={UI_FONT} aria-live="off">
                    <Keyboard className="w-3.5 h-3.5" />
                    本轮 {typing.chars} 字 · {typing.cpm} 字/分
                  </div>
                )}
                <div className="diary-tags" role="group" aria-label="标签" style={UI_FONT}>
                  <span className="diary-tags__label">标签</span>
                  {DIARY_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`diary-chip${draft.tags.includes(tag) ? ' is-on' : ''}`}
                      aria-pressed={draft.tags.includes(tag)}
                      onClick={() =>
                        updateDraft({
                          tags: draft.tags.includes(tag)
                            ? draft.tags.filter((item) => item !== tag)
                            : [...draft.tags, tag],
                        })
                      }
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="diary-file"
        onChange={(event) => void handleImport(event)}
      />
    </section>
  )
}

export default Diary
