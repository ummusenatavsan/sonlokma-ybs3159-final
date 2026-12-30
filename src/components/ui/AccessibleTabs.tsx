import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface Tab {
  id: string
  label: string
  content: ReactNode
}

export function AccessibleTabs({ label, tabs, activeId, onChange }: {
  label: string; tabs: readonly Tab[]; activeId: string; onChange: (id: string) => void
}) {
  const prefix = useId()
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const selectedId = tabs.find(tab => tab.id === activeId)?.id ?? tabs[0]?.id

  function move(event: KeyboardEvent, index: number) {
    const offsets: Record<string, number> = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }
    const next = tabs[offsets[event.key]]
    if (!next) return
    event.preventDefault()
    onChange(next.id)
    buttons.current.get(next.id)?.focus()
  }

  return <div className="accessible-tabs">
    <div role="tablist" aria-label={label}>
      {tabs.map((tab, index) => <button type="button" role="tab" key={tab.id}
        ref={node => { if (node) buttons.current.set(tab.id, node); else buttons.current.delete(tab.id) }}
        id={prefix + '-tab-' + tab.id} aria-controls={prefix + '-panel-' + tab.id}
        aria-selected={selectedId === tab.id} tabIndex={selectedId === tab.id ? 0 : -1}
        onClick={() => onChange(tab.id)} onKeyDown={event => move(event, index)}>
        {tab.label}
      </button>)}
    </div>
    {tabs.map(tab => <div key={tab.id} id={prefix + '-panel-' + tab.id} role="tabpanel"
      aria-labelledby={prefix + '-tab-' + tab.id} hidden={selectedId !== tab.id} tabIndex={0}>
      {tab.content}
    </div>)}
  </div>
}
