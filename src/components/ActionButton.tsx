import type { ButtonHTMLAttributes } from 'react'
import Icon, { type IconName } from './Icon'

export type ActionVariant = 'action' | 'success' | 'danger' | 'neutral'

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string
  icon: IconName
  variant?: ActionVariant
  iconOnly?: boolean
  busy?: boolean
  busyLabel?: string
}

export default function ActionButton({
  label,
  icon,
  variant = 'neutral',
  iconOnly = false,
  busy = false,
  busyLabel,
  className = '',
  disabled,
  type = 'button',
  ...props
}: Props) {
  const text = busy && busyLabel ? busyLabel : label
  return <button
    {...props}
    type={type}
    className={`action-button is-${variant}${iconOnly ? ' is-icon-only' : ''}${className ? ` ${className}` : ''}`}
    aria-label={iconOnly ? text : props['aria-label']}
    aria-busy={busy || undefined}
    data-tooltip={iconOnly ? text : undefined}
    disabled={disabled || busy}
  >
    <Icon name={icon} />
    {!iconOnly && <span>{text}</span>}
  </button>
}
