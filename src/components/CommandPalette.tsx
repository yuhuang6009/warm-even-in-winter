import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import {
  FlaskConical,
  Home,
  Images,
  LayoutDashboard,
  NotebookPen,
  Package,
  Plus,
  Search,
  Settings,
} from 'lucide-react'

import './CommandPalette.css'

type PaletteCommand = {
  id: string
  label: string
  hint: string
  icon: typeof Home
  path: string
  group: '页面' | '操作'
}

const COMMANDS: PaletteCommand[] = [
  { id: 'home', label: '首页', hint: '#/', icon: Home, path: '/', group: '页面' },
  { id: 'console', label: '控制台 · 仪表盘', hint: '#/console', icon: LayoutDashboard, path: '/console', group: '页面' },
  { id: 'settings', label: '控制台 · 设置', hint: '#/console?tab=settings', icon: Settings, path: '/console?tab=settings', group: '页面' },
  { id: 'photos', label: '照片墙', hint: '#/photos', icon: Images, path: '/photos', group: '页面' },
  { id: 'diary', label: '日记', hint: '#/diary', icon: NotebookPen, path: '/diary', group: '页面' },
  { id: 'lab', label: 'AI 实验室', hint: '#/lab', icon: FlaskConical, path: '/lab', group: '页面' },
  { id: 'skills', label: '技能档案', hint: '#/skills', icon: Package, path: '/skills', group: '页面' },
  { id: 'diary-new', label: '写一篇新日记', hint: '#/diary', icon: Plus, path: '/diary?new=1', group: '操作' },
]

function CommandPalette() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('lumora:command-open', onOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('lumora:command-open', onOpen)
    }
  }, [])

  const run = (command: PaletteCommand) => {
    setOpen(false)
    navigate(command.path)
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="全局命令面板"
      overlayClassName="lumora-command__overlay"
      contentClassName="lumora-command__panel"
    >
      <div className="lumora-command__input-row">
        <Search className="lumora-command__search" aria-hidden="true" />
        <Command.Input
          autoFocus
          placeholder="搜索页面或操作…"
          className="lumora-command__input"
        />
        <kbd className="lumora-command__kbd">Esc</kbd>
      </div>

      <Command.List className="lumora-command__list">
        <Command.Empty className="lumora-command__empty">没有找到相关命令</Command.Empty>
        {(['页面', '操作'] as const).map((group) => (
          <Command.Group key={group} heading={group} className="lumora-command__group">
            {COMMANDS.filter((command) => command.group === group).map((command) => {
              const Icon = command.icon
              return (
                <Command.Item
                  key={command.id}
                  value={`${command.label} ${command.hint}`}
                  onSelect={() => run(command)}
                  className="lumora-command__item"
                >
                  <Icon className="lumora-command__icon" aria-hidden="true" />
                  <span className="lumora-command__label">{command.label}</span>
                  <span className="lumora-command__hint">{command.hint}</span>
                </Command.Item>
              )
            })}
          </Command.Group>
        ))}
      </Command.List>

      <div className="lumora-command__footer" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>↵</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
    </Command.Dialog>
  )
}

export default CommandPalette
