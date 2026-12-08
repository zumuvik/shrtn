import { useState } from 'react'
import { cx } from './UI'

/** Official 64×64 skill icon from the PAYDAY 2 wiki. */
export function SkillIcon({
  id,
  size = 46,
  className,
}: {
  id: string
  size?: number
  className?: string
}) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <img
      aria-hidden
      alt=""
      draggable={false}
      loading="lazy"
      width={size}
      height={size}
      src={`/assets/skills/${id}.png`}
      className={cx('skill-icon', className)}
      onError={() => setBroken(true)}
    />
  )
}
