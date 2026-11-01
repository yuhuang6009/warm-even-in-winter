import { useCallback, useEffect, useRef, useState } from 'react'
import { fallbackState, fetchPhotoState, type PhotoState } from '../lib/photos'

export type PhotoSource = 'loading' | 'api' | 'fallback'

export function usePhotos() {
  const [state, setState] = useState<PhotoState | null>(null)
  const [source, setSource] = useState<PhotoSource>('loading')
  const [error, setError] = useState<string | null>(null)
  const mountedRef = useRef(true)
  const requestRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    controllerRef.current?.abort()
    const requestId = ++requestRef.current
    const controller = new AbortController()
    controllerRef.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 5000)

    try {
      const next = await fetchPhotoState(controller.signal)
      if (requestId !== requestRef.current || !mountedRef.current) return
      setState(next)
      setSource('api')
    } catch (err) {
      if (requestId !== requestRef.current || !mountedRef.current) return
      setState(fallbackState())
      setSource('fallback')
      setError(
        controller.signal.aborted
          ? '照片服务连接超时'
          : err instanceof Error
            ? err.message
            : '照片服务暂时不可用',
      )
    } finally {
      window.clearTimeout(timeout)
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const timer = window.setTimeout(() => void load(), 0)
    return () => {
      mountedRef.current = false
      window.clearTimeout(timer)
      controllerRef.current?.abort()
    }
  }, [load])

  const applyState = useCallback((next: PhotoState) => {
    setState(next)
    setSource('api')
    setError(null)
  }, [])

  const reload = useCallback(() => {
    setSource('loading')
    setError(null)
    return load()
  }, [load])

  return { state, source, error, reload, applyState }
}
