import { iconExt } from '../data/iconExt'
import { cx } from './UI'

/**
 * Official 64×64 skill icon from the PAYDAY 2 wiki.
 *
 * Icons were re-encoded to WebP by scripts/convert_icons_webp.py. A handful of
 * flat palette PNGs came out smaller than any WebP quality in the ladder and
 * stayed .png; that list is generated into src/data/iconExt.ts, so the right
 * extension is known up front. Probing by letting the .webp 404 first would work
 * but logs a failed request per icon on every page view.
 */
export function SkillIcon({
  id,
  size = 46,
  className,
}: {
  id: string
  size?: number
  className?: string
}) {
  return (
    <img
      aria-hidden
      alt=""
      draggable={false}
      loading="lazy"
      width={size}
      height={size}
      src={`/assets/skills/${id}.${iconExt(id)}`}
      className={cx('skill-icon', className)}
    />
  )
}
