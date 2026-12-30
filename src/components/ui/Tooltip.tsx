import { useId, useState, type ReactNode } from 'react'

export function Tooltip({ label, children, onSelect, selected }: {
  label: string; children: ReactNode; onSelect?: () => void; selected?: boolean
}) {
  const id = useId()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const visible = (hovered || focused) && !dismissed

  return <span className="tooltip-anchor" onPointerEnter={() => { setHovered(true); setDismissed(false) }}
    onPointerLeave={() => setHovered(false)}>
    <button type="button" className="tooltip-trigger" aria-describedby={id} aria-pressed={selected}
      onClick={() => { setDismissed(false); onSelect?.() }}
      onFocus={() => { setFocused(true); setDismissed(false) }} onBlur={() => setFocused(false)}
      onKeyDown={event => {
        if (event.key === 'Escape' && visible) {
          event.stopPropagation()
          setDismissed(true)
        }
      }}>
      {children}
    </button>
    <span id={id} role="tooltip" className="tooltip-bubble" hidden={!visible}>{label}</span>
  </span>
}
