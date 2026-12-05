import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Images,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'

import { usePhotos } from '../hooks/usePhotos'
import { mediaUrl } from '../lib/backend'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_PHOTOS,
  MAX_ROUNDS,
  MAX_UPLOAD_BYTES,
  MIN_ROUNDS,
  deletePhoto,
  isAcceptedImage,
  replacePhoto,
  reorderPhotos,
  savePhotoRounds,
  updatePhotoTitle,
  uploadPhoto,
  type PhotoRecord,
  type PhotoState,
} from '../lib/photos'

import './PhotoManager.css'

type Status = { kind: 'info' | 'success' | 'error'; text: string }

interface PhotoCardProps {
  photo: PhotoRecord
  index: number
  total: number
  busy: boolean
  onMove: (photo: PhotoRecord, direction: -1 | 1) => void
  onDelete: (photo: PhotoRecord) => void
  onReplace: (photo: PhotoRecord) => void
  onTitleSave: (photo: PhotoRecord, title: string) => void
}

function PhotoCard({
  photo,
  index,
  total,
  busy,
  onMove,
  onDelete,
  onReplace,
  onTitleSave,
}: PhotoCardProps) {
  const commitTitle = (value: string) => {
    const next = value.trim()
    if (next !== photo.title) onTitleSave(photo, next)
  }

  return (
    <article className="photo-manager__card">
      <img
        src={mediaUrl(photo.url)}
        alt={photo.title || '照片'}
        className="photo-manager__thumb"
        loading="lazy"
        draggable={false}
      />
      <div className="photo-manager__card-body">
        <input
          key={photo.title}
          className="photo-manager__title-input"
          defaultValue={photo.title}
          maxLength={80}
          placeholder="照片标题"
          aria-label={`第 ${index + 1} 张照片的标题`}
          disabled={busy}
          onBlur={(event) => commitTitle(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
        <div className="photo-manager__actions">
          <button
            type="button"
            className="photo-manager__icon-btn"
            onClick={() => onMove(photo, -1)}
            disabled={busy || index === 0}
            aria-label="上移照片"
            title="上移"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="photo-manager__icon-btn"
            onClick={() => onMove(photo, 1)}
            disabled={busy || index === total - 1}
            aria-label="下移照片"
            title="下移"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="photo-manager__icon-btn"
            onClick={() => onReplace(photo)}
            disabled={busy}
            aria-label="替换照片"
            title="替换"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="photo-manager__icon-btn photo-manager__icon-btn--danger"
            onClick={() => onDelete(photo)}
            disabled={busy}
            aria-label="删除照片"
            title="删除"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  )
}

function PhotoManager() {
  const { state, source, error, reload, applyState } = usePhotos()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [roundsDraft, setRoundsDraft] = useState<number | null>(null)
  const [dragDepth, setDragDepth] = useState(0)
  const [replaceTarget, setReplaceTarget] = useState<PhotoRecord | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)

  const photos = state?.photos ?? []
  const canEdit = source === 'api'
  const currentRounds = roundsDraft ?? state?.rounds ?? 3
  const roundsChanged = Boolean(state && currentRounds !== state.rounds)
  const totalTiles = photos.length * currentRounds

  const run = async (action: () => Promise<PhotoState>, success: string) => {
    if (busy) return
    setBusy(true)
    setStatus({ kind: 'info', text: '处理中…' })
    try {
      const next = await action()
      applyState(next)
      setStatus(null)
      toast.success(success)
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : '操作失败，请重试',
      })
    } finally {
      setBusy(false)
    }
  }

  const validateFile = (file: File): string | null => {
    if (file.size === 0) return `${file.name} 是空文件`
    if (!isAcceptedImage(file)) return `${file.name} 不是支持的图片格式`
    if (file.size > MAX_UPLOAD_BYTES) return `${file.name} 超过 10 MB`
    return null
  }

  const handleFiles = async (files: FileList | File[]) => {
    if (!canEdit || busy) return
    const list = Array.from(files)
    if (list.length === 0) return
    const valid: File[] = []
    const errors: string[] = []
    for (const file of list) {
      const message = validateFile(file)
      if (message) errors.push(message)
      else valid.push(file)
    }
    if (valid.length === 0) {
      setStatus({ kind: 'error', text: errors[0] ?? '没有可上传的图片' })
      return
    }

    const remaining = MAX_PHOTOS - photos.length
    if (remaining <= 0) {
      setStatus({ kind: 'error', text: `最多支持 ${MAX_PHOTOS} 张照片` })
      return
    }
    const batch = valid.slice(0, remaining)
    const skipped = list.length - batch.length
    setBusy(true)
    setStatus({ kind: 'info', text: '正在上传…' })
    let latest: PhotoState | null = null
    let uploaded = 0
    try {
      for (const file of batch) {
        const fallbackTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || '照片'
        latest = await uploadPhoto(file, fallbackTitle)
        uploaded += 1
        applyState(latest)
      }
      setStatus(null)
      toast.success(`已添加 ${uploaded} 张照片${skipped > 0 ? `，跳过 ${skipped} 张` : ''}`)
    } catch (err) {
      if (latest) applyState(latest)
      setStatus({
        kind: 'error',
        text: `${uploaded > 0 ? `已上传 ${uploaded} 张，` : ''}${
          err instanceof Error ? err.message : '上传失败'
        }`,
      })
    } finally {
      setBusy(false)
    }
  }

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length > 0) void handleFiles(files)
  }

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!canEdit) return
    setDragDepth((depth) => depth + 1)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragDepth((depth) => Math.max(0, depth - 1))
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (canEdit) event.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragDepth(0)
    if (canEdit && event.dataTransfer.files.length > 0) {
      void handleFiles(event.dataTransfer.files)
    }
  }

  const requestReplace = (photo: PhotoRecord) => {
    if (!canEdit || busy) return
    setReplaceTarget(photo)
    replaceInputRef.current?.click()
  }

  const handleReplacePick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const target = replaceTarget
    setReplaceTarget(null)
    if (!target || !files[0]) return
    const file = files[0]
    const message = validateFile(file)
    if (message) {
      setStatus({ kind: 'error', text: message })
      return
    }
    void run(() => replacePhoto(target.id, file), '照片已替换')
  }

  const handleDelete = (photo: PhotoRecord) => {
    if (!canEdit || busy) return
    if (!window.confirm(`删除「${photo.title || '这张照片'}」？此操作会同时删除本地文件。`)) {
      return
    }
    void run(() => deletePhoto(photo.id), '照片已删除')
  }

  const handleMove = (photo: PhotoRecord, direction: -1 | 1) => {
    if (!canEdit || busy || !state) return
    const index = state.photos.findIndex((item) => item.id === photo.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= state.photos.length) return
    const ids = state.photos.map((item) => item.id)
    const temp = ids[index]
    ids[index] = ids[target]
    ids[target] = temp
    void run(() => reorderPhotos(ids), '排序已更新')
  }

  const handleTitleSave = (photo: PhotoRecord, title: string) => {
    if (!canEdit || busy) return
    void run(() => updatePhotoTitle(photo.id, title), '标题已保存')
  }

  const changeRounds = (delta: number) => {
    setRoundsDraft(Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, currentRounds + delta)))
  }

  const handleSaveRounds = () => {
    if (!canEdit || busy || !state || !roundsChanged) return
    void run(() => savePhotoRounds(currentRounds), '轮次已保存')
  }

  return (
    <div className="photo-manager">
      <div className="photo-manager__panel glass-panel" aria-busy={busy}>
        <header className="photo-manager__head">
          <div className="photo-manager__heading">
            <span className="photo-manager__heading-icon">
              <Images className="w-4 h-4" />
            </span>
            <div>
              <h2 className="photo-manager__title">照片墙管理</h2>
              <p className="photo-manager__sub">
                {canEdit
                  ? '拖拽或点击加号上传 · 修改会保存到本地 data/photos'
                  : source === 'fallback'
                    ? '本地照片服务未连接 · 当前为只读模式'
                    : '正在连接本地照片服务…'}
              </p>
            </div>
          </div>
          {canEdit && (
            <span className="photo-manager__count">
              {photos.length} / {MAX_PHOTOS}
            </span>
          )}
        </header>

        <div className="photo-manager__body">
          {source === 'loading' && (
            <div className="photo-manager__loading">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>正在读取照片…</span>
            </div>
          )}

          {source === 'fallback' && (
            <div className="photo-manager__notice">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <div>
                <strong>当前无法连接本地照片服务</strong>
                <p>
                  {error ||
                    '照片管理需要本机 FastAPI 后端运行；静态托管时只展示内置照片。'}
                </p>
                <button
                  type="button"
                  className="photo-manager__retry"
                  onClick={() => {
                    setStatus(null)
                    void reload()
                  }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重试
                </button>
              </div>
            </div>
          )}

          {canEdit && state && (
            <>
              <section className="photo-manager__rounds" aria-label="照片墙轮次">
                <div>
                  <p className="photo-manager__rounds-title">轮次</p>
                  <p className="photo-manager__rounds-hint">
                    每张照片重复 {currentRounds} 轮 = {totalTiles} 个图块
                  </p>
                </div>
                <div className="photo-manager__rounds-controls">
                  <div className="photo-manager__stepper">
                    <button
                      type="button"
                      onClick={() => changeRounds(-1)}
                      disabled={busy || currentRounds <= MIN_ROUNDS}
                      aria-label="减少轮次"
                    >
                      −
                    </button>
                    <span>{currentRounds}</span>
                    <button
                      type="button"
                      onClick={() => changeRounds(1)}
                      disabled={busy || currentRounds >= MAX_ROUNDS}
                      aria-label="增加轮次"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="photo-manager__save"
                    onClick={handleSaveRounds}
                    disabled={busy || !roundsChanged}
                  >
                    {roundsChanged ? '保存轮次' : '已保存'}
                  </button>
                </div>
              </section>

              <div
                className={`photo-manager__dropzone${dragDepth > 0 ? ' is-dragging' : ''}`}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                  multiple
                  className="photo-manager__file-input"
                  onChange={handlePick}
                />
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                  className="photo-manager__file-input"
                  onChange={handleReplacePick}
                />
                <div className="photo-manager__grid">
                  <button
                    type="button"
                    className="photo-manager__add"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy || photos.length >= MAX_PHOTOS}
                  >
                    {busy ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    <span>添加照片</span>
                    <small>{photos.length >= MAX_PHOTOS ? '已达上限' : '拖入图片也可以'}</small>
                  </button>
                  {photos.map((photo, index) => (
                    <PhotoCard
                      key={photo.id}
                      photo={photo}
                      index={index}
                      total={photos.length}
                      busy={busy}
                      onMove={handleMove}
                      onDelete={handleDelete}
                      onReplace={requestReplace}
                      onTitleSave={handleTitleSave}
                    />
                  ))}
                </div>
                {photos.length === 0 && (
                  <p className="photo-manager__empty">
                    还没有照片，点击「添加照片」或把图片拖进来。
                  </p>
                )}
              </div>

              <p className="photo-manager__hint">
                支持 JPEG / PNG / GIF / WebP，单张不超过 10 MB；文件保存在
                <code>workstation/ai-workbench/data/photos</code>。
              </p>
            </>
          )}
        </div>

        {status && (
          <div
            className={`photo-manager__status photo-manager__status--${status.kind}`}
            role="status"
            aria-live="polite"
          >
            {status.kind === 'success' ? (
              <Check className="w-3.5 h-3.5" />
            ) : status.kind === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5" />
            ) : (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export default PhotoManager
