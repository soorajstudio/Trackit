import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

type Props = {
  name: string
  label: string
  initial: string
  required: boolean
  choices: string[]
  onChange?: (value: string) => void
}

// Editable suggestions share the form's theme and still accept arbitrary text.
export function SuggestionField({ name, label, initial, required, choices, onChange }: Props) {
  const id = useId()
  const listId = id + '-list'
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(initial)
  const [query, setQuery] = useState<string | null>(null)
  const [active, highlight] = useState(-1)
  const visible = choices.filter((s) => s.toLowerCase().includes(query?.trim().toLowerCase() || ''))
  const expanded = query !== null && visible.length > 0
  function update(text: string) {
    setValue(text)
    onChange?.(text)
  }
  function close() {
    setQuery(null)
    highlight(-1)
  }
  function show() {
    setQuery('')
    highlight(choices.indexOf(value))
  }
  function select(text: string) {
    update(text)
    close()
    input.current?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    const list = menu.current
    const field = input.current
    if (!list || !field || !expanded) return
    // A top-layer list can extend past the scrolling dialog without being clipped.
    list.showPopover?.()
    const viewport = window.visualViewport
    function position() {
      const rect = field!.getBoundingClientRect()
      const top = viewport?.offsetTop || 0
      const bottom = top + (viewport?.height || innerHeight)
      const roomBelow = bottom - rect.bottom - 14
      const roomAbove = rect.top - top - 14
      const above = roomBelow < Math.min(250, list!.scrollHeight + 2) && roomAbove > roomBelow
      const room = above ? roomAbove : roomBelow
      Object.assign(list!.style, {
        width: rect.width + 'px',
        left: rect.left + 'px',
        maxHeight: Math.min(250, Math.max(0, room)) + 'px',
        top: (above ? rect.top - 6 : rect.bottom + 6) + 'px',
        transform: above ? 'translateY(-100%)' : 'none',
      })
    }
    position()
    const dialog = field.closest('dialog')
    dialog?.addEventListener('scroll', position)
    dialog?.addEventListener('transitionend', position)
    window.addEventListener('resize', position)
    viewport?.addEventListener('resize', position)
    viewport?.addEventListener('scroll', position)
    return () => {
      dialog?.removeEventListener('scroll', position)
      dialog?.removeEventListener('transitionend', position)
      window.removeEventListener('resize', position)
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
    }
  }, [expanded, visible.length])
  useLayoutEffect(() => {
    if (active >= 0) menu.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, expanded])

  return (
    <div className="suggestion">
      <label htmlFor={id}>{label}</label>
      <div className="suggestion-input">
        <input
          id={id}
          name={name}
          ref={input}
          value={value}
          required={required}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && active >= 0 ? listId + '-' + active : undefined}
          onClick={show}
          onBlur={close}
          onChange={(e) => {
            update(e.target.value)
            setQuery(e.target.value)
            highlight(-1)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape' && expanded) {
              e.preventDefault()
              e.stopPropagation()
              close()
            } else if (e.key === 'Enter' && expanded && active >= 0) {
              e.preventDefault()
              select(visible[active])
            } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && choices.length) {
              e.preventDefault()
              if (!expanded) setQuery('')
              const size = expanded ? visible.length : choices.length
              const down = e.key === 'ArrowDown'
              highlight(active < 0 ? (down ? 0 : size - 1) : (active + (down ? 1 : -1) + size) % size)
            }
          }}
        />
        {choices.length > 0 && (
          <button
            type="button"
            className="plain"
            tabIndex={-1}
            aria-label={'Toggle ' + label + ' options'}
            aria-expanded={expanded}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              input.current?.focus({ preventScroll: true })
              if (expanded) close()
              else show()
            }}
          >
            <ChevronDown />
          </button>
        )}
      </div>
      {expanded && (
        <div
          ref={menu}
          id={listId}
          className="suggestion-menu"
          popover="manual"
          role="listbox"
          aria-label={label}
        >
          {visible.map((text, i) => (
            <div
              key={text}
              id={listId + '-' + i}
              role="option"
              aria-selected={text === value}
              className={active === i ? 'focused' : ''}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(text)}
            >
              {text}
              {text === value && <Check />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
