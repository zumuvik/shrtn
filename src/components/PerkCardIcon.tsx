import { PERKS } from '../data/perks'

/**
 * Native PAYDAY 2 perk-card icons, composited into one sprite atlas
 * (`public/assets/perks/perks.webp`). The atlas has 9 columns (cards 1..9)
 * and one row per deck, in `PERKS` order.
 */
const COLS = 9
const ROWS = PERKS.length
const ROW_BY_DECK = new Map(PERKS.map((perk, index) => [perk.id, index]))

export function PerkCardIcon({
  deckId,
  tier,
  className,
}: {
  deckId: string
  tier: number
  className?: string
}) {
  const row = ROW_BY_DECK.get(deckId) ?? 0
  const col = Math.min(COLS - 1, Math.max(0, tier - 1))
  return (
    <span
      aria-hidden="true"
      className={className ? `perk-card-icon ${className}` : 'perk-card-icon'}
      style={{
        backgroundImage: "url('/assets/perks/perks.webp')",
        backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
        backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
      }}
    />
  )
}
