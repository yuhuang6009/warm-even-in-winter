// 后端地址：构建时通过 VITE_BACKEND_URL 注入；不设时为空串，走同源相对路径。
export const BACKEND = ((import.meta.env.VITE_BACKEND_URL as string | undefined) ?? '').replace(
  /\/+$/,
  '',
)

export function apiUrl(path: string): string {
  return `${BACKEND}${path.startsWith('/') ? path : `/${path}`}`
}

// 后端返回的上传图才需要拼后端地址；内置资源（Vite import 的 URL）保持原样。
export function mediaUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url)) return url
  if (url.startsWith('/uploads/')) return `${BACKEND}${url}`
  return url
}
