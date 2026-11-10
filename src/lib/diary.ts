export type DiaryEntry = {
  id: string
  date: string
  title: string
  body: string
  mood: string | null
  tags: string[]
  createdAt: number
  updatedAt: number
}

export const DIARY_TAGS = ['算法', '题目', '项目', '生活', '阅读'] as const

export const DIARY_MOODS = [
  { id: 'calm', label: '平静' },
  { id: 'happy', label: '开心' },
  { id: 'tired', label: '疲惫' },
  { id: 'stuck', label: '卡住' },
  { id: 'proud', label: '有进展' },
] as const

const DB_NAME = 'lumora.diary'
const DB_VERSION = 1
const STORE = 'entries'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('无法打开日记数据库'))
  })
  return dbPromise
}

function isEntry(value: unknown): value is DiaryEntry {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.date === 'string' &&
    typeof row.title === 'string' &&
    typeof row.body === 'string' &&
    (row.mood === null || typeof row.mood === 'string') &&
    Array.isArray(row.tags) &&
    row.tags.every((tag) => typeof tag === 'string') &&
    typeof row.createdAt === 'number' &&
    typeof row.updatedAt === 'number'
  )
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function dateKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function createEntry(date = dateKey()): DiaryEntry {
  const now = Date.now()
  return {
    id: newId(),
    date,
    title: '',
    body: '',
    mood: null,
    tags: [],
    createdAt: now,
    updatedAt: now,
  }
}

function byRecent(a: DiaryEntry, b: DiaryEntry): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return b.updatedAt - a.updatedAt
}

export function sortEntries(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort(byRecent)
}

export async function listEntries(): Promise<DiaryEntry[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
    request.onsuccess = () => {
      resolve((request.result as unknown[]).filter(isEntry).sort(byRecent))
    }
    request.onerror = () => reject(request.error ?? new Error('读取日记失败'))
  })
}

export async function saveEntry(entry: DiaryEntry): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).put(entry)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error ?? new Error('保存日记失败'))
  })
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error ?? new Error('删除日记失败'))
  })
}

export function entryChars(body: string): number {
  return body.replace(/\s/g, '').length
}

export function totalChars(entries: DiaryEntry[]): number {
  return entries.reduce((sum, entry) => sum + entryChars(entry.body), 0)
}

export function dayStreak(entries: DiaryEntry[], today = dateKey()): number {
  const dates = new Set(entries.map((entry) => entry.date))
  const cursor = new Date(`${today}T00:00:00`)
  if (!dates.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (dates.has(dateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export function exportEntries(entries: DiaryEntry[]): string {
  return JSON.stringify(
    { version: 1, exportedAt: new Date().toISOString(), entries },
    null,
    2,
  )
}

export type ImportResult = { added: number; updated: number; skipped: number }

export async function importEntries(text: string): Promise<ImportResult> {
  const parsed: unknown = JSON.parse(text)
  const rows =
    Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { entries?: unknown }).entries)
        ? (parsed as { entries: unknown[] }).entries
        : null
  if (!rows) throw new Error('文件格式不正确')

  const existing = new Set((await listEntries()).map((entry) => entry.id))
  const result: ImportResult = { added: 0, updated: 0, skipped: 0 }
  const merged = new Map<string, DiaryEntry>()

  for (const row of rows) {
    if (!isEntry(row)) {
      result.skipped += 1
      continue
    }
    const entry = { ...row, tags: [...new Set(row.tags)] }
    merged.set(entry.id, entry)
    if (existing.has(entry.id)) result.updated += 1
    else result.added += 1
  }

  for (const entry of merged.values()) await saveEntry(entry)
  return result
}

export function downloadJson(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
