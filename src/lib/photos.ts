import type { DriftWallItem } from '../components/DriftWall'
import photo1015 from '../assets/1015-900x1200.jpg'
import photo1018 from '../assets/1018-900x1200.jpg'
import photo1039 from '../assets/1039-900x1200.jpg'
import photo1043 from '../assets/1043-900x1200.jpg'
import summer from '../assets/summer.jpg'
import { apiUrl, mediaUrl } from './backend'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_PHOTOS = 60
export const MIN_ROUNDS = 1
export const MAX_ROUNDS = 6

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ACCEPTED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif'])

export interface PhotoRecord {
  id: string
  title: string
  url: string
  createdAt: number
}

export interface PhotoState {
  rounds: number
  photos: PhotoRecord[]
}

const FALLBACK_PHOTOS = [
  { image: photo1015, title: '照片 1' },
  { image: photo1018, title: '照片 2' },
  { image: photo1039, title: '照片 3' },
  { image: photo1043, title: '照片 4' },
  { image: summer, title: '照片 5' },
]

export function isAcceptedImage(file: File): boolean {
  if (ACCEPTED_IMAGE_TYPES.includes(file.type)) return true
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return ACCEPTED_IMAGE_EXTS.has(ext)
}

export function fallbackState(): PhotoState {
  return {
    rounds: 3,
    photos: FALLBACK_PHOTOS.map((photo, index) => ({
      id: `fallback-${index + 1}`,
      title: photo.title,
      url: photo.image,
      createdAt: 0,
    })),
  }
}

export function buildWallItems(state: PhotoState): DriftWallItem[] {
  const { photos, rounds } = state
  if (photos.length === 0 || rounds < 1) return []
  const total = photos.length * rounds
  return Array.from({ length: total }, (_, index) => {
    const round = Math.floor(index / photos.length)
    const photo = photos[(index + round) % photos.length]
    return { image: mediaUrl(photo.url), title: photo.title }
  })
}

function parsePhotoState(payload: unknown): PhotoState {
  if (!payload || typeof payload !== 'object') {
    throw new Error('照片接口返回格式不正确')
  }
  const data = payload as { rounds?: unknown; photos?: unknown }
  const rounds = Number(data.rounds)
  if (!Number.isInteger(rounds) || rounds < MIN_ROUNDS || rounds > MAX_ROUNDS) {
    throw new Error('照片轮次数据不正确')
  }
  if (!Array.isArray(data.photos)) {
    throw new Error('照片列表数据不正确')
  }
  const photos: PhotoRecord[] = data.photos.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error('照片数据不正确')
    }
    const item = entry as { id?: unknown; title?: unknown; url?: unknown; createdAt?: unknown }
    if (typeof item.id !== 'string' || !item.id) {
      throw new Error('照片 id 不正确')
    }
    if (typeof item.url !== 'string' || !item.url) {
      throw new Error('照片地址不正确')
    }
    const createdAt = Number(item.createdAt)
    return {
      id: item.id,
      title: typeof item.title === 'string' ? item.title : '',
      url: item.url,
      createdAt: Number.isFinite(createdAt) ? createdAt : 0,
    }
  })
  if (new Set(photos.map((photo) => photo.id)).size !== photos.length) {
    throw new Error('照片 id 重复')
  }
  return { rounds, photos }
}

async function readState(response: Response): Promise<PhotoState> {
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    throw new Error(`请求失败（${response.status}）`)
  }
  if (!response.ok) {
    const detail =
      payload && typeof payload === 'object' && 'detail' in payload
        ? (payload as { detail?: unknown }).detail
        : undefined
    if (typeof detail === 'string') throw new Error(detail)
    if (Array.isArray(detail)) throw new Error('请求参数不正确')
    throw new Error(`请求失败（${response.status}）`)
  }
  return parsePhotoState(payload)
}

export async function fetchPhotoState(signal?: AbortSignal): Promise<PhotoState> {
  const response = await fetch(apiUrl('/api/photos'), { signal, cache: 'no-store' })
  return readState(response)
}

export async function uploadPhoto(file: File, title?: string): Promise<PhotoState> {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  const response = await fetch(apiUrl('/api/photos'), { method: 'POST', body: form })
  return readState(response)
}

export async function replacePhoto(id: string, file: File): Promise<PhotoState> {
  const form = new FormData()
  form.append('file', file)
  const response = await fetch(apiUrl(`/api/photos/${encodeURIComponent(id)}/image`), {
    method: 'PUT',
    body: form,
  })
  return readState(response)
}

export async function deletePhoto(id: string): Promise<PhotoState> {
  const response = await fetch(apiUrl(`/api/photos/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  })
  return readState(response)
}

export async function updatePhotoTitle(id: string, title: string): Promise<PhotoState> {
  const response = await fetch(apiUrl(`/api/photos/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  })
  return readState(response)
}

export async function reorderPhotos(ids: string[]): Promise<PhotoState> {
  const response = await fetch(apiUrl('/api/photos/reorder'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  })
  return readState(response)
}

export async function savePhotoRounds(rounds: number): Promise<PhotoState> {
  const response = await fetch(apiUrl('/api/photos/settings'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rounds }),
  })
  return readState(response)
}
