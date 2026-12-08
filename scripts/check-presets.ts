import { ARMOR_BY_ID, EQUIPMENT_BY_ID, PERK_GADGET, PERK_BY_ID, THROWABLE_BY_ID } from '../src/data/perks'
import { PRESETS, presetToBuild } from '../src/data/presets'
import { ALL_SKILLS } from '../src/data/skills'
import { sanitizeBuild, totalPoints, validateBuild } from '../src/lib/build'
import { decodeBuild, encodeBuild } from '../src/lib/codec'
import { computeStats } from '../src/lib/stats'

let failures = 0

for (const preset of PRESETS) {
  const build = sanitizeBuild(presetToBuild(preset))
  const total = totalPoints(build)
  const errors: string[] = []

  if (total !== 120) errors.push(`points ${total} != 120`)
  for (const issue of validateBuild(build)) errors.push(issue.message)

  if (!PERK_BY_ID[preset.perk]) errors.push(`bad perk ${preset.perk}`)
  if (!ARMOR_BY_ID[preset.armor]) errors.push(`bad armor ${preset.armor}`)
  if (!EQUIPMENT_BY_ID[preset.equipment]) errors.push(`bad equipment ${preset.equipment}`)
  if (!THROWABLE_BY_ID[preset.throwable]) errors.push(`bad throwable ${preset.throwable}`)
  const gadget = PERK_GADGET[build.perk]
  if (gadget && build.throwable !== gadget) errors.push(`gadget should be ${gadget}`)

  const code = encodeBuild(build)
  const round = decodeBuild(code)
  if (!round) errors.push('codec decode failed')
  else if (totalPoints(round) !== total) errors.push('codec point mismatch')

  const stats = computeStats(build, total)
  if (preset.armor === 'ictv' && !stats.breakdown.ironManAced) errors.push('ICTV without Iron Man Ace')

  if (errors.length) failures += 1
  console.log(
    `${errors.length ? 'FAIL' : 'ok  '} ${preset.id.padEnd(28)} pts=${String(total).padStart(3)} hp=${String(stats.hp).padStart(3)} armor=${String(stats.armor).padStart(3)} crit=${stats.critChance}% dodge=${stats.dodge}% code=${code.length}`,
  )
  errors.forEach((e) => console.log(`     - ${e}`))
}

console.log(`\nskills: ${ALL_SKILLS.length}; presets: ${PRESETS.length}; failures: ${failures}`)
