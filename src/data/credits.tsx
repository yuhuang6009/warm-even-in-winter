import type { ReactNode } from 'react'
import { Code2, Sparkles, Type } from 'lucide-react'
import type { GlassIconsItem } from '../components/GlassIcons'
import stillmindIcon from '../assets/credits/stillmind.png'
import warpTextIcon from '../assets/credits/warp-text.png'
import githubAvatar from '../assets/credits/github-avatar.png'

const GITHUB_MARK = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="w-full h-full">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
)

export interface CreditLink {
  label: string
  hint: string
  href: string
  /** 首页底栏用的小线稿图标 */
  icon: ReactNode
  /** 控制台仪表盘 GlassIcons 用的玻璃图标 */
  glass: {
    icon: ReactNode
    color: string
    className: string
  }
}

export const CREDIT_LINKS: CreditLink[] = [
  {
    label: 'Stillmind',
    hint: 'Stillmind prompt · Motionsites',
    href: 'https://motionsites.ai/design/stillmind',
    icon: <Sparkles strokeWidth={1.75} className="w-full h-full" />,
    glass: {
      icon: <img src={stillmindIcon} alt="" draggable={false} />,
      color: 'purple',
      className: 'glass-icon--img',
    },
  },
  {
    label: 'Warp Text',
    hint: 'Warp Text · React Bits',
    href: 'https://www.reactbits.dev/text-animations/warp-text',
    icon: <Type strokeWidth={1.75} className="w-full h-full" />,
    glass: {
      icon: <img src={warpTextIcon} alt="" draggable={false} />,
      color: 'blue',
      className: 'glass-icon--img',
    },
  },
  {
    label: 'GitHub',
    hint: 'GitHub · yuhuang6009',
    href: 'https://github.com/yuhuang6009',
    icon: GITHUB_MARK,
    glass: {
      icon: <img src={githubAvatar} alt="" draggable={false} />,
      color: 'orange',
      className: 'glass-icon--avatar',
    },
  },
  {
    label: 'Source',
    hint: 'Source code on GitHub',
    href: 'https://github.com/yuhuang6009/warm-even-in-winter',
    icon: <Code2 strokeWidth={1.75} className="w-full h-full" />,
    glass: {
      icon: GITHUB_MARK,
      color: 'teal',
      className: 'glass-icon--img',
    },
  },
]

export const GLASS_CREDIT_ITEMS: GlassIconsItem[] = CREDIT_LINKS.map((link) => ({
  icon: link.glass.icon,
  label: link.label,
  color: link.glass.color,
  href: link.href,
  target: '_blank',
  className: link.glass.className,
}))
