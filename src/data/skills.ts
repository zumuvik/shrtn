export type Tier = 1 | 2 | 3 | 4

export interface Localized {
  name: string
  basic: string
  aced: string
}

export interface SkillDef {
  id: string
  tier: Tier
  en: Localized
  ru: Localized
}

export interface SubtreeDef {
  id: string
  name: { en: string; ru: string }
  skills: SkillDef[]
}

export interface TreeDef {
  id: string
  name: { en: string; ru: string }
  accent: string
  subtrees: SubtreeDef[]
}

/** Point cost per tier: [basic, ace increment]. */
export const TIER_COST: Record<Tier, [number, number]> = {
  1: [1, 3],
  2: [2, 4],
  3: [3, 6],
  4: [4, 8],
}

/** Points required in a subtree to open a tier. Tier 4 depends on Infamy. */
export function tierThreshold(tier: Tier, infamy: boolean): number {
  if (tier === 1) return 0
  if (tier === 2) return 1
  if (tier === 3) return 3
  return infamy ? 16 : 18
}

export const TREES: TreeDef[] = [
  {
    id: "mastermind",
    name: { en: "Mastermind", ru: "\u041c\u0430\u043d\u0438\u043f\u0443\u043b\u044f\u0442\u043e\u0440" },
    accent: "#38bdf8",
    subtrees: [
      {
        id: "medic",
        name: { en: "Medic", ru: "\u041c\u0435\u0434\u0438\u043a" },
        skills: [
          {
            id: "combat-medic",
            tier: 1,
            en: { name: "Combat Medic", basic: "You gain a 30% damage reduction for 5 seconds both after and during reviving another player.", aced: "Reviving a crew member gives them 30% more health." },
            ru: { name: "\u0411\u043e\u0435\u0432\u043e\u0439 \u043c\u0435\u0434\u0438\u043a", basic: "\u221230% \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u043c\u043e\u0433\u043e \u0443\u0440\u043e\u043d\u0430 5 \u0441 \u0432\u043e \u0432\u0440\u0435\u043c\u044f \u0438 \u043f\u043e\u0441\u043b\u0435 \u043f\u043e\u0434\u044a\u0451\u043c\u0430 \u0441\u043e\u044e\u0437\u043d\u0438\u043a\u0430.", aced: "\u041f\u043e\u0434\u043d\u044f\u0442\u044b\u0435 \u0441\u043e\u044e\u0437\u043d\u0438\u043a\u0438 \u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u044e\u0442\u0441\u044f \u0441 +30% \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f." },
          },
          {
            id: "quick-fix",
            tier: 2,
            en: { name: "Quick Fix", basic: "Decreases your First Aid Kit and Doctor Bag deploy time by 50%.", aced: "Crew members that use your First Aid Kits or Doctor Bags take 10% less damage for 120 seconds." },
            ru: { name: "\u0421\u043a\u043e\u0440\u0430\u044f \u043f\u043e\u043c\u043e\u0449\u044c", basic: "\u0420\u0430\u0437\u0432\u0451\u0440\u0442\u044b\u0432\u0430\u043d\u0438\u0435 \u0430\u043f\u0442\u0435\u0447\u0435\u043a \u0438 \u0434\u043e\u043a\u0442\u043e\u0440\u0441\u043a\u0438\u0445 \u0441\u0443\u043c\u043e\u043a \u043d\u0430 50% \u0431\u044b\u0441\u0442\u0440\u0435\u0435.", aced: "\u041d\u0430\u043f\u0430\u0440\u043d\u0438\u043a\u0438 \u043f\u043e\u0441\u043b\u0435 \u0432\u0430\u0448\u0435\u0439 \u0430\u043f\u0442\u0435\u0447\u043a\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 \u221210% \u0443\u0440\u043e\u043d\u0430 \u043d\u0430 120 \u0441." },
          },
          {
            id: "painkillers",
            tier: 2,
            en: { name: "Painkillers", basic: "Crew members you revive take 30% less damage for 5 seconds.", aced: "The damage reduction is increased by an additional 50%." },
            ru: { name: "\u041e\u0431\u0435\u0437\u0431\u043e\u043b\u0438\u0432\u0430\u044e\u0449\u0435\u0435", basic: "\u041f\u043e\u0434\u043d\u044f\u0442\u044b\u0435 \u0432\u0430\u043c\u0438 \u0441\u043e\u044e\u0437\u043d\u0438\u043a\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 \u221230% \u0443\u0440\u043e\u043d\u0430 5 \u0441.", aced: "\u0421\u043d\u0438\u0436\u0435\u043d\u0438\u0435 \u0443\u0440\u043e\u043d\u0430 \u0443\u0441\u0438\u043b\u0435\u043d\u043e \u0435\u0449\u0451 \u043d\u0430 50%." },
          },
          {
            id: "uppers",
            tier: 3,
            en: { name: "Uppers", basic: "Adds 7 more First Aid Kits to your inventory.", aced: "Adds 3 First Aid Kits to your inventory. Your deployed First Aid Kits will be automatically used if a player is downed within a 5 meter radius of the First Aid Kit. This cannot occur more than once every 20 seconds." },
            ru: { name: "\u041a\u043e\u043b\u0451\u0441\u0430", basic: "+7 \u0430\u043f\u0442\u0435\u0447\u0435\u043a \u0432 \u0438\u043d\u0432\u0435\u043d\u0442\u0430\u0440\u044c.", aced: "+3 \u0430\u043f\u0442\u0435\u0447\u043a\u0438; \u0441\u0430\u043c\u0438 \u043f\u043e\u0434\u043d\u0438\u043c\u0430\u044e\u0442 \u0443\u043f\u0430\u0432\u0448\u0435\u0433\u043e \u0432 \u0440\u0430\u0434\u0438\u0443\u0441\u0435 5 \u043c (\u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 20 \u0441)." },
          },
          {
            id: "combat-doctor",
            tier: 3,
            en: { name: "Combat Doctor", basic: "You can now deploy 2 Doctor Bags instead of just one.", aced: "Your doctor bags have 2 more charges." },
            ru: { name: "\u0411\u043e\u0435\u0432\u043e\u0439 \u0432\u0440\u0430\u0447", basic: "\u041c\u043e\u0436\u043d\u043e \u0440\u0430\u0437\u0432\u0435\u0440\u043d\u0443\u0442\u044c 2 \u0434\u043e\u043a\u0442\u043e\u0440\u0441\u043a\u0438\u0435 \u0441\u0443\u043c\u043a\u0438 \u0432\u043c\u0435\u0441\u0442\u043e \u043e\u0434\u043d\u043e\u0439.", aced: "\u0414\u043e\u043a\u0442\u043e\u0440\u0441\u043a\u0438\u0435 \u0441\u0443\u043c\u043a\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 +2 \u0437\u0430\u0440\u044f\u0434\u0430." },
          },
          {
            id: "inspire",
            tier: 4,
            en: { name: "Inspire", basic: "You revive crew members 100% faster. Shouting at your teammates will increase their movement and reload speed by 20% for 10 seconds.", aced: "There is a 100% chance that you can revive crew members at a distance of up to 9 meters by shouting at them. This cannot occur more than once every 20 seconds." },
            ru: { name: "\u0412\u0434\u043e\u0445\u043d\u043e\u0432\u0435\u043d\u0438\u0435", basic: "\u041f\u043e\u0434\u043d\u0438\u043c\u0430\u0435\u0442\u0435 \u043d\u0430 100% \u0431\u044b\u0441\u0442\u0440\u0435\u0435. \u041a\u0440\u0438\u043a \u0434\u0430\u0451\u0442 \u0441\u043e\u044e\u0437\u043d\u0438\u043a\u0430\u043c +20% \u043a \u0431\u0435\u0433\u0443 \u0438 \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0435 \u043d\u0430 10 \u0441.", aced: "100% \u0448\u0430\u043d\u0441 \u043f\u043e\u0434\u043d\u044f\u0442\u044c \u0441\u043e\u044e\u0437\u043d\u0438\u043a\u0430 \u043a\u0440\u0438\u043a\u043e\u043c \u0441 9 \u043c (\u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 20 \u0441)." },
          },
        ],
      },
      {
        id: "controller",
        name: { en: "Controller", ru: "\u041a\u043e\u043c\u0430\u043d\u0434\u0438\u0440" },
        skills: [
          {
            id: "forced-friendship",
            tier: 1,
            en: { name: "Forced Friendship", basic: "Increases your supply of cable ties by 4. You can cable tie hostages 75% faster.", aced: "You and your crew gain 0.5 damage absorption for each hostage you have. This effect stacks with up to a maximum of 8 hostages. Note: This skill does not stack with other players Forced Friendship skills." },
            ru: { name: "\u041d\u0430\u0432\u044f\u0437\u0430\u043d\u043d\u0430\u044f \u0434\u0440\u0443\u0436\u0431\u0430", basic: "+4 \u0441\u0442\u044f\u0436\u043a\u0438, \u0437\u0430\u043b\u043e\u0436\u043d\u0438\u043a\u043e\u0432 \u0432\u044f\u0436\u0435\u0442\u0435 \u043d\u0430 75% \u0431\u044b\u0441\u0442\u0440\u0435\u0435.", aced: "\u0412\u044b \u0438 \u043a\u043e\u043c\u0430\u043d\u0434\u0430 \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442\u0435 0.5 \u043f\u043e\u0433\u043b\u043e\u0449\u0435\u043d\u0438\u044f \u0443\u0440\u043e\u043d\u0430 \u0437\u0430 \u0437\u0430\u043b\u043e\u0436\u043d\u0438\u043a\u0430 (\u0434\u043e 8)." },
          },
          {
            id: "confident",
            tier: 2,
            en: { name: "Confident", basic: "The power and range of your intimidation is increased by 50%.", aced: "You can now have 2 converted enemies at the same time." },
            ru: { name: "\u041b\u0438\u0434\u0435\u0440", basic: "\u0421\u0438\u043b\u0430 \u0438 \u0440\u0430\u0434\u0438\u0443\u0441 \u0437\u0430\u043f\u0443\u0433\u0438\u0432\u0430\u043d\u0438\u044f +50%.", aced: "\u041c\u043e\u0436\u043d\u043e \u0434\u0435\u0440\u0436\u0430\u0442\u044c 2 \u043e\u0431\u0440\u0430\u0449\u0451\u043d\u043d\u044b\u0445 \u0432\u0440\u0430\u0433\u0430 \u043e\u0434\u043d\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u043e." },
          },
          {
            id: "joker",
            tier: 2,
            en: { name: "Joker", basic: "You can convert a non-special enemy to fight on your side. This cannot be done during stealth and the enemy must have surrendered in order for you to convert them. You can only convert one non-special enemy at a time.", aced: "Your converted enemy deal 35% more damage. The time taken to convert an enemy is reduced by 65%." },
            ru: { name: "\u0414\u0436\u043e\u043a\u0435\u0440", basic: "\u041e\u0431\u0440\u0430\u0449\u0430\u0435\u0442\u0435 \u043e\u0434\u043d\u043e\u0433\u043e \u0441\u0434\u0430\u0432\u0448\u0435\u0433\u043e\u0441\u044f \u0432\u0440\u0430\u0433\u0430 (\u043d\u0435 \u0441\u043f\u0435\u0446) \u043d\u0430 \u0441\u0432\u043e\u044e \u0441\u0442\u043e\u0440\u043e\u043d\u0443.", aced: "\u041e\u0431\u0440\u0430\u0449\u0451\u043d\u043d\u044b\u0439 \u043d\u0430\u043d\u043e\u0441\u0438\u0442 +35% \u0443\u0440\u043e\u043d\u0430, \u043e\u0431\u0440\u0430\u0449\u0435\u043d\u0438\u0435 \u043d\u0430 65% \u0431\u044b\u0441\u0442\u0440\u0435\u0435." },
          },
          {
            id: "stockholm-syndrome",
            tier: 3,
            en: { name: "Stockholm Syndrome", basic: "Civilians are intimidated by the noise you make and remain intimidated 50% longer.", aced: "Your hostages will not flee when they have been rescued by law enforcers. Whenever you get into custody, your hostages will trade themselves for your safe return. This effect can occur during assaults, but only 1 time during a heist." },
            ru: { name: "\u0421\u0442\u043e\u043a\u0433\u043e\u043b\u044c\u043c\u0441\u043a\u0438\u0439 \u0441\u0438\u043d\u0434\u0440\u043e\u043c", basic: "\u0413\u0440\u0430\u0436\u0434\u0430\u043d\u0441\u043a\u0438\u0435 \u043e\u0441\u0442\u0430\u044e\u0442\u0441\u044f \u0437\u0430\u043f\u0443\u0433\u0430\u043d\u043d\u044b\u043c\u0438 \u043d\u0430 50% \u0434\u043e\u043b\u044c\u0448\u0435.", aced: "\u0417\u0430\u043b\u043e\u0436\u043d\u0438\u043a\u0438 \u043d\u0435 \u0443\u0431\u0435\u0433\u0430\u044e\u0442 \u0438 \u043e\u0434\u0438\u043d \u0440\u0430\u0437 \u043e\u0431\u043c\u0435\u043d\u0438\u0432\u0430\u044e\u0442 \u0441\u0435\u0431\u044f \u043d\u0430 \u0432\u0430\u0441." },
          },
          {
            id: "partners-in-crime",
            tier: 3,
            en: { name: "Partners In Crime", basic: "Having a converted enemy increases your movement speed by 10%. Your converted enemy takes 45% less damage.", aced: "Having a converted enemy increases your health by 30%. Your converted enemy takes an additional 54% less damage." },
            ru: { name: "\u0421\u043e\u043e\u0431\u0449\u043d\u0438\u043a", basic: "+10% \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u0441 \u043e\u0431\u0440\u0430\u0449\u0451\u043d\u043d\u044b\u043c \u0432\u0440\u0430\u0433\u043e\u043c; \u043e\u043d \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442 \u043d\u0430 45% \u043c\u0435\u043d\u044c\u0448\u0435 \u0443\u0440\u043e\u043d\u0430.", aced: "+30% \u043a \u043c\u0430\u043a\u0441\u0438\u043c\u0443\u043c\u0443 \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f. \u041e\u0431\u0440\u0430\u0449\u0451\u043d\u043d\u044b\u0439 \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442 \u0435\u0449\u0451 \u043d\u0430 54% \u043c\u0435\u043d\u044c\u0448\u0435 \u0443\u0440\u043e\u043d\u0430." },
          },
          {
            id: "hostage-taker",
            tier: 4,
            en: { name: "Hostage Taker", basic: "Having at least one of your own hostage or converted law enforcer makes you regenerate 1.5% health every 5 seconds.", aced: "Having at least one of your own hostage or converted law enforcer makes you regenerate 4.5% health every 5 seconds." },
            ru: { name: "\u0421\u043f\u0435\u043a\u0443\u043b\u044f\u043d\u0442", basic: "\u0421 \u0437\u0430\u043b\u043e\u0436\u043d\u0438\u043a\u043e\u043c \u0438\u043b\u0438 \u043e\u0431\u0440\u0430\u0449\u0451\u043d\u043d\u044b\u043c \u043a\u043e\u043f\u043e\u043c \u2014 \u0440\u0435\u0433\u0435\u043d\u0435\u0440\u0430\u0446\u0438\u044f 1.5% HP \u043a\u0430\u0436\u0434\u044b\u0435 5 \u0441.", aced: "\u0420\u0435\u0433\u0435\u043d\u0435\u0440\u0430\u0446\u0438\u044f \u043f\u043e\u0432\u044b\u0448\u0435\u043d\u0430 \u0434\u043e 4.5% HP \u043a\u0430\u0436\u0434\u044b\u0435 5 \u0441." },
          },
        ],
      },
      {
        id: "sharpshooter",
        name: { en: "Sharpshooter", ru: "\u0421\u043d\u0430\u0439\u043f\u0435\u0440" },
        skills: [
          {
            id: "stable-shot",
            tier: 1,
            en: { name: "Stable Shot", basic: "You gain 8 weapon stability.", aced: "You gain 16 weapon accuracy while standing still." },
            ru: { name: "\u0421\u0442\u0440\u0435\u043b\u044c\u0431\u0430 \u0441\u0442\u043e\u044f", basic: "+8 \u043a \u0443\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u043e\u0441\u0442\u0438 \u043e\u0440\u0443\u0436\u0438\u044f.", aced: "+16 \u043a \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438, \u043f\u043e\u043a\u0430 \u0441\u0442\u043e\u0438\u0442\u0435 \u043d\u0430 \u043c\u0435\u0441\u0442\u0435." },
          },
          {
            id: "rifleman",
            tier: 2,
            en: { name: "Rifleman", basic: "Your snap to zoom is 100% faster with all weapons. Your movement speed is unhindered while using steel sight.", aced: "Your weapon zoom level is increased by 25% with all weapons. Your weapon accuracy while moving with SMGs, Assault Rifles and Sniper Rifles is increased by 16." },
            ru: { name: "\u041c\u0430\u0441\u0442\u0435\u0440 \u0432\u0438\u043d\u0442\u043e\u0432\u043e\u043a", basic: "\u0412\u0441\u043a\u0438\u0434\u044b\u0432\u0430\u043d\u0438\u0435 \u043f\u0440\u0438\u0446\u0435\u043b\u0430 \u043d\u0430 100% \u0431\u044b\u0441\u0442\u0440\u0435\u0435; \u0434\u0432\u0438\u0436\u0435\u043d\u0438\u0435 \u043d\u0435 \u043c\u0435\u0448\u0430\u0435\u0442 \u043f\u0440\u0438\u0446\u0435\u043b\u0438\u0432\u0430\u043d\u0438\u044e.", aced: "+25% \u043a \u043f\u0440\u0438\u0431\u043b\u0438\u0436\u0435\u043d\u0438\u044e \u0438 +16 \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u0432 \u0434\u0432\u0438\u0436\u0435\u043d\u0438\u0438 \u0441 \u041f\u041f/\u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0430\u043c\u0438/\u0441\u043d\u0430\u0439\u043f\u0435\u0440\u043a\u0430\u043c\u0438." },
          },
          {
            id: "marksman",
            tier: 2,
            en: { name: "Marksman", basic: "You gain 8 weapon accuracy with all SMGs, Assault Rifles and Sniper Rifles fired in single shot fire mode.", aced: "You gain a 20% accuracy bonus while aiming down sights with all SMGs, Assault Rifles and Sniper Rifles fired in single shot fire mode." },
            ru: { name: "\u041c\u0435\u0442\u043a\u0438\u0439 \u0441\u0442\u0440\u0435\u043b\u043e\u043a", basic: "+8 \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u0434\u043b\u044f \u041f\u041f, \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u043e\u0432 \u0438 \u0441\u043d\u0430\u0439\u043f\u0435\u0440\u043e\u043a \u0432 \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u043e\u043c \u0440\u0435\u0436\u0438\u043c\u0435.", aced: "+20% \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u043f\u0440\u0438 \u043f\u0440\u0438\u0446\u0435\u043b\u0438\u0432\u0430\u043d\u0438\u0438 \u0438\u0437 \u044d\u0442\u043e\u0433\u043e \u043e\u0440\u0443\u0436\u0438\u044f." },
          },
          {
            id: "ammo-efficiency",
            tier: 3,
            en: { name: "Ammo Efficiency", basic: "Getting 3 headshots in less than 6 seconds will refund 1 bullet to your used weapon. Can only be triggered by SMGs, Assault Rifles and Sniper Rifles fired in single shot mode.", aced: "The amount of headshots required is reduced to 2." },
            ru: { name: "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u044f \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432", basic: "3 \u0445\u0435\u0434\u0448\u043e\u0442\u0430 \u0437\u0430 6 \u0441 \u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u044e\u0442 1 \u043f\u0430\u0442\u0440\u043e\u043d (\u041f\u041f/\u0430\u0432\u0442\u043e\u043c\u0430\u0442/\u0441\u043d\u0430\u0439\u043f\u0435\u0440\u043a\u0430, \u043e\u0434\u0438\u043d\u043e\u0447\u043d\u044b\u0439).", aced: "\u0422\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u0438\u0435 \u0441\u043d\u0438\u0436\u0435\u043d\u043e \u0434\u043e 2 \u0445\u0435\u0434\u0448\u043e\u0442\u043e\u0432." },
          },
          {
            id: "aggressive-reload",
            tier: 3,
            en: { name: "Aggressive Reload", basic: "Increases your reload speed with SMGs, Assault Rifles and Sniper Rifles by 15%.", aced: "Any killing headshot will increase your reload speed by 100% for 4 seconds. Can only be triggered by SMGs, Assault Rifles and Sniper Rifles fired in single shot fire mode." },
            ru: { name: "\u041b\u043e\u0432\u043a\u043e\u0441\u0442\u044c \u0440\u0443\u043a", basic: "+15% \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0438 \u041f\u041f, \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u043e\u0432 \u0438 \u0441\u043d\u0430\u0439\u043f\u0435\u0440\u043e\u043a.", aced: "\u0423\u0431\u0438\u0439\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439 \u0445\u0435\u0434\u0448\u043e\u0442 \u0434\u0430\u0451\u0442 +100% \u043a \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0435 \u043d\u0430 4 \u0441." },
          },
          {
            id: "graze",
            tier: 4,
            en: { name: "Graze", basic: "Snipers that hit their target deal 20% of the damage dealt in a 100cm radius around the bullet trajectory.", aced: "If a bullet would headshot-kill someone, the graze skill will deal 100% of the weapon's damage instead of 20%." },
            ru: { name: "\u041a\u0430\u0441\u0430\u043d\u0438\u0435", basic: "\u041f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u044f \u0438\u0437 \u0441\u043d\u0430\u0439\u043f\u0435\u0440\u043a\u0438 \u043d\u0430\u043d\u043e\u0441\u044f\u0442 20% \u0443\u0440\u043e\u043d\u0430 \u0432 \u0440\u0430\u0434\u0438\u0443\u0441\u0435 1 \u043c \u043e\u0442 \u0442\u0440\u0430\u0435\u043a\u0442\u043e\u0440\u0438\u0438.", aced: "\u0425\u0435\u0434\u0448\u043e\u0442-\u0443\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u043d\u0430\u043d\u043e\u0441\u0438\u0442 100% \u0443\u0440\u043e\u043d\u0430 \u043e\u0440\u0443\u0436\u0438\u044f \u043f\u043e \u043f\u043b\u043e\u0449\u0430\u0434\u0438." },
          },
        ],
      },
    ],
  },
  {
    id: "enforcer",
    name: { en: "Enforcer", ru: "\u0428\u0442\u0443\u0440\u043c\u043e\u0432\u0438\u043a" },
    accent: "#f59e0b",
    subtrees: [
      {
        id: "shotgunner",
        name: { en: "Shotgunner", ru: "\u041e\u0445\u043e\u0442\u043d\u0438\u043a" },
        skills: [
          {
            id: "underdog",
            tier: 1,
            en: { name: "Underdog", basic: "When three or more enemies are within 18 meters of you, you receive a 15% damage bonus that lasts for 7 seconds.", aced: "When three or more enemies are within 18 meters of you, you also receive a 10% damage reduction that lasts for 7 seconds." },
            ru: { name: "\u0417\u0430\u0433\u043d\u0430\u043d\u043d\u044b\u0439 \u0437\u0432\u0435\u0440\u044c", basic: "3+ \u0432\u0440\u0430\u0433\u0430 \u0432 \u0440\u0430\u0434\u0438\u0443\u0441\u0435 18 \u043c \u0434\u0430\u044e\u0442 +15% \u0443\u0440\u043e\u043d\u0430 \u043d\u0430 7 \u0441.", aced: "\u0414\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u043e \u221210% \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u043c\u043e\u0433\u043e \u0443\u0440\u043e\u043d\u0430, \u043f\u043e\u043a\u0430 \u044d\u0444\u0444\u0435\u043a\u0442 \u0430\u043a\u0442\u0438\u0432\u0435\u043d." },
          },
          {
            id: "shotgun-cqb",
            tier: 2,
            en: { name: "Shotgun CQB", basic: "You reload shotguns 15% faster.", aced: "You reload shotguns 35% faster. You gain a 125% increase steel sight speed when using Shotguns." },
            ru: { name: "\u041f\u0440\u043e\u0444\u0435\u0441\u0441\u0438\u043e\u043d\u0430\u043b \u0431\u043b\u0438\u0436\u043d\u0435\u0433\u043e \u0431\u043e\u044f", basic: "\u041f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043d\u0430 15% \u0431\u044b\u0441\u0442\u0440\u0435\u0435.", aced: "\u041f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043d\u0430 35% \u0431\u044b\u0441\u0442\u0440\u0435\u0435. \u041f\u0440\u0438\u0446\u0435\u043b\u0438\u0432\u0430\u043d\u0438\u0435 \u0441 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u043c \u043d\u0430 125% \u0431\u044b\u0441\u0442\u0440\u0435\u0435." },
          },
          {
            id: "shotgun-impact",
            tier: 2,
            en: { name: "Shotgun Impact", basic: "Your weapon stability with all shotguns is increased by 8. You deal 5% more damage with shotguns.", aced: "You deal an additional 10% more damage with shotguns." },
            ru: { name: "\u0423\u0434\u0430\u0440 \u0434\u0440\u043e\u0431\u044c\u044e", basic: "\u0423\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u043e\u0441\u0442\u044c \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 +8. \u0423\u0440\u043e\u043d \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 +5%.", aced: "\u0423\u0440\u043e\u043d \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u043e +10%." },
          },
          {
            id: "far-away",
            tier: 3,
            en: { name: "Far Away", basic: "Your accuracy bonus while aiming down sights with Shotguns is increased by 40%.", aced: "You gain a 50% increased effective range with Shotguns when aiming down sights." },
            ru: { name: "\u0418\u0437\u0434\u0430\u043b\u0435\u043a\u0430", basic: "\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043f\u0440\u0438 \u043f\u0440\u0438\u0446\u0435\u043b\u0438\u0432\u0430\u043d\u0438\u0438 +40%.", aced: "\u042d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u0430\u044f \u0434\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043f\u0440\u0438 \u043f\u0440\u0438\u0446\u0435\u043b\u0438\u0432\u0430\u043d\u0438\u0438 +50%." },
          },
          {
            id: "close-by",
            tier: 3,
            en: { name: "Close By", basic: "You can now hip-fire with your Shotguns while sprinting.", aced: "Your rate of fire is increased by 35% while firing from the hip with single shot Shotguns. Shotguns with magazines have their magazine sizes increased by 15 shells." },
            ru: { name: "\u0412\u0431\u043b\u0438\u0437\u0438", basic: "\u041c\u043e\u0436\u043d\u043e \u0441\u0442\u0440\u0435\u043b\u044f\u0442\u044c \u043e\u0442 \u0431\u0435\u0434\u0440\u0430 \u0438\u0437 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043d\u0430 \u0431\u0435\u0433\u0443.", aced: "\u0421\u043a\u043e\u0440\u043e\u0441\u0442\u0440\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u043e\u0434\u043d\u043e\u0437\u0430\u0440\u044f\u0434\u043d\u044b\u0445 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 \u043e\u0442 \u0431\u0435\u0434\u0440\u0430 +35%. \u041c\u0430\u0433\u0430\u0437\u0438\u043d\u044b \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u0432 +15 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432." },
          },
          {
            id: "overkill",
            tier: 4,
            en: { name: "Overkill", basic: "When you kill an enemy with a shotgun or the OVE9000 portable saw, you receive a 75% damage increase for 20 seconds.", aced: "The damage bonus now applies to all weapons. Skill must still be activated using a Shotgun or the OVE9000 portable saw. Your weapon swap speed is increased by 80%." },
            ru: { name: "Overkill", basic: "\u0423\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u0438\u0437 \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u0430 \u0438\u043b\u0438 \u043f\u0438\u043b\u044b OVE9000 \u0434\u0430\u0451\u0442 +75% \u0443\u0440\u043e\u043d\u0430 \u043d\u0430 20 \u0441.", aced: "\u0411\u043e\u043d\u0443\u0441 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u043d\u0430 \u0432\u0441\u0451 \u043e\u0440\u0443\u0436\u0438\u0435, \u043d\u043e \u0430\u043a\u0442\u0438\u0432\u0438\u0440\u0443\u0435\u0442\u0441\u044f \u0434\u0440\u043e\u0431\u043e\u0432\u0438\u043a\u043e\u043c \u0438\u043b\u0438 \u043f\u0438\u043b\u043e\u0439. \u0421\u043a\u043e\u0440\u043e\u0441\u0442\u044c \u0441\u043c\u0435\u043d\u044b \u043e\u0440\u0443\u0436\u0438\u044f +80%." },
          },
        ],
      },
      {
        id: "tank",
        name: { en: "Tank", ru: "\u0422\u0430\u043d\u043a" },
        skills: [
          {
            id: "resilience",
            tier: 1,
            en: { name: "Resilience", basic: "Increase your armor recovery rate by 15%.", aced: "Reduce the visual effect duration of Flashbangs by 75%." },
            ru: { name: "\u0421\u0442\u043e\u0439\u043a\u043e\u0441\u0442\u044c", basic: "\u0421\u043a\u043e\u0440\u043e\u0441\u0442\u044c \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0431\u0440\u043e\u043d\u0438 +15%.", aced: "\u0414\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u044d\u0444\u0444\u0435\u043a\u0442\u0430 \u0441\u0432\u0435\u0442\u043e\u0448\u0443\u043c\u043e\u0432\u044b\u0445 \u0433\u0440\u0430\u043d\u0430\u0442 \u221275%." },
          },
          {
            id: "die-hard",
            tier: 2,
            en: { name: "Die Hard", basic: "You take 50% less damage while interacting with objects.", aced: "Increases the armor of all Ballistic vests by 20." },
            ru: { name: "\u041a\u0440\u0435\u043f\u043a\u0438\u0439 \u043e\u0440\u0435\u0448\u0435\u043a", basic: "\u0423\u0440\u043e\u043d \u043f\u0440\u0438 \u0432\u0437\u0430\u0438\u043c\u043e\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0438 \u0441 \u043e\u0431\u044a\u0435\u043a\u0442\u0430\u043c\u0438 \u221250%.", aced: "\u0411\u0440\u043e\u043d\u044f \u0432\u0441\u0435\u0445 \u0431\u0440\u043e\u043d\u0435\u0436\u0438\u043b\u0435\u0442\u043e\u0432 +20." },
          },
          {
            id: "transporter",
            tier: 2,
            en: { name: "Transporter", basic: "You can throw bags 50% further.", aced: "For each 10 armor points the bag movement penalty is reduced by 1%." },
            ru: { name: "\u0422\u0440\u0430\u043d\u0441\u043f\u043e\u0440\u0442\u0435\u0440", basic: "\u0414\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u0431\u0440\u043e\u0441\u043a\u0430 \u0441\u0443\u043c\u043e\u043a +50%.", aced: "\u0428\u0442\u0440\u0430\u0444 \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u0441 \u0441\u0443\u043c\u043a\u043e\u0439 \u0441\u043d\u0438\u0436\u0430\u0435\u0442\u0441\u044f \u043d\u0430 1% \u0437\u0430 \u043a\u0430\u0436\u0434\u044b\u0435 10 \u0431\u0440\u043e\u043d\u0438." },
          },
          {
            id: "shock-and-awe",
            tier: 3,
            en: { name: "Shock And Awe", basic: "Increases the armor recovery rate for you and your crew by 25%.", aced: "Enables your weapons to have a chance to knock back Shield enemies when attacking them. Ranged weapons' knock back chance is increased the higher the total damage of the weapon is. Melee weapons' knock back chance is 100%." },
            ru: { name: "\u0428\u043e\u043a \u0438 \u0442\u0440\u0435\u043f\u0435\u0442", basic: "\u0421\u043a\u043e\u0440\u043e\u0441\u0442\u044c \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0431\u0440\u043e\u043d\u0438 \u0432\u0430\u043c \u0438 \u043a\u043e\u043c\u0430\u043d\u0434\u0435 +25%.", aced: "\u041e\u0440\u0443\u0436\u0438\u0435 \u043c\u043e\u0436\u0435\u0442 \u043e\u0442\u0431\u0440\u0430\u0441\u044b\u0432\u0430\u0442\u044c \u0449\u0438\u0442\u043e\u043d\u043e\u0441\u0446\u0435\u0432; \u0431\u043b\u0438\u0436\u043d\u0438\u0439 \u0431\u043e\u0439 \u2014 100% \u0448\u0430\u043d\u0441." },
          },
          {
            id: "bullseye",
            tier: 3,
            en: { name: "Bullseye", basic: "You regenerate 5 armor for each successful headshot. This effect cannot occur more than once every 2 seconds.", aced: "You regenerate an additional 20 armor for each successful headshot." },
            ru: { name: "\u041c\u0435\u0442\u043a\u0438\u0439 \u0441\u0442\u0440\u0435\u043b\u043e\u043a", basic: "\u041a\u0430\u0436\u0434\u043e\u0435 \u043f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0435 \u0432 \u0433\u043e\u043b\u043e\u0432\u0443 \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u0430\u0432\u043b\u0438\u0432\u0430\u0435\u0442 5 \u0431\u0440\u043e\u043d\u0438 (\u043d\u0435 \u0447\u0430\u0449\u0435 \u0440\u0430\u0437\u0430 \u0432 2 \u0441).", aced: "\u0414\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u043e +20 \u0431\u0440\u043e\u043d\u0438 \u0437\u0430 \u043f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0435 \u0432 \u0433\u043e\u043b\u043e\u0432\u0443." },
          },
          {
            id: "iron-man",
            tier: 4,
            en: { name: "Iron Man", basic: "Your total armor values is increased by 30%.", aced: "Unlocks the ability to wear the Improved Combined Tactical Vest." },
            ru: { name: "\u0416\u0435\u043b\u0435\u0437\u043d\u044b\u0439 \u0447\u0435\u043b\u043e\u0432\u0435\u043a", basic: "\u041e\u0431\u0449\u0430\u044f \u0431\u0440\u043e\u043d\u044f +30%.", aced: "\u041e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u0443\u043b\u0443\u0447\u0448\u0435\u043d\u043d\u044b\u0439 \u043a\u043e\u043c\u0431\u0438\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u044b\u0439 \u0442\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u0436\u0438\u043b\u0435\u0442 (ICTV)." },
          },
        ],
      },
      {
        id: "ammo-specialist",
        name: { en: "Ammo Specialist", ru: "\u041f\u0430\u0434\u0430\u043b\u044c\u0449\u0438\u043a" },
        skills: [
          {
            id: "scavenger",
            tier: 1,
            en: { name: "Scavenger", basic: "Your ammo box pick up range is increased by 50%.", aced: "Every 6th enemy you kill will drop an extra ammo box." },
            ru: { name: "\u041f\u0430\u0434\u0430\u043b\u044c\u0449\u0438\u043a", basic: "\u0420\u0430\u0434\u0438\u0443\u0441 \u043f\u043e\u0434\u0431\u043e\u0440\u0430 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 +50%.", aced: "\u041a\u0430\u0436\u0434\u044b\u0439 6-\u0439 \u0443\u0431\u0438\u0442\u044b\u0439 \u0432\u0440\u0430\u0433 \u0434\u0430\u0451\u0442 \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u0443\u044e \u043a\u043e\u0440\u043e\u0431\u043a\u0443 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432." },
          },
          {
            id: "bulletstorm",
            tier: 2,
            en: { name: "Bulletstorm", basic: "Ammo bags placed by you grant players the ability to shoot without depleting their ammunition for up to 5 seconds after interacting with it. The more ammo players replenish, the longer the duration of the effect.", aced: "Increases the base duration of the effect by up to 15 seconds." },
            ru: { name: "\u0421\u0432\u0438\u043d\u0446\u043e\u0432\u044b\u0439 \u043b\u0438\u0432\u0435\u043d\u044c", basic: "\u042f\u0449\u0438\u043a \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 \u043f\u043e\u0437\u0432\u043e\u043b\u044f\u0435\u0442 \u0441\u0442\u0440\u0435\u043b\u044f\u0442\u044c \u0431\u0435\u0437 \u0440\u0430\u0441\u0445\u043e\u0434\u0430 \u0431\u043e\u0435\u0437\u0430\u043f\u0430\u0441\u0430 \u0434\u043e 5 \u0441; \u0447\u0435\u043c \u0431\u043e\u043b\u044c\u0448\u0435 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 \u043f\u043e\u0434\u043e\u0431\u0440\u0430\u043d\u043e, \u0442\u0435\u043c \u0434\u043e\u043b\u044c\u0448\u0435.", aced: "\u0411\u0430\u0437\u043e\u0432\u0430\u044f \u0434\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u044d\u0444\u0444\u0435\u043a\u0442\u0430 \u0443\u0432\u0435\u043b\u0438\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044f \u0434\u043e 15 \u0441." },
          },
          {
            id: "portable-saw",
            tier: 2,
            en: { name: "Portable Saw", basic: "Unlocks the OVE9000 portable saw for you to use as a secondary weapon.", aced: "You gain 1 extra saw blade for the OVE9000 portable saw. You replace your saw blades with carbon blades, increasing your saw efficiency by 40%." },
            ru: { name: "\u041f\u043e\u0440\u0442\u0430\u0442\u0438\u0432\u043d\u0430\u044f \u043f\u0438\u043b\u0430", basic: "\u041e\u0442\u043a\u0440\u044b\u0432\u0430\u0435\u0442 \u043f\u0438\u043b\u0443 OVE9000 \u0432 \u0441\u043b\u043e\u0442 \u0432\u0442\u043e\u0440\u0438\u0447\u043d\u043e\u0433\u043e \u043e\u0440\u0443\u0436\u0438\u044f.", aced: "+1 \u043b\u0435\u0437\u0432\u0438\u0435. \u041a\u0430\u0440\u0431\u043e\u043d\u043e\u0432\u044b\u0435 \u043b\u0435\u0437\u0432\u0438\u044f \u043f\u043e\u0432\u044b\u0448\u0430\u044e\u0442 \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c \u043f\u0438\u043b\u044b \u043d\u0430 40%." },
          },
          {
            id: "extra-lead",
            tier: 3,
            en: { name: "Extra Lead", basic: "You can now place 2 ammo bags instead of just one.", aced: "Each ammo bag contains 50% more ammunition." },
            ru: { name: "\u0414\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0435 \u043f\u0430\u0442\u0440\u043e\u043d\u044b", basic: "\u041c\u043e\u0436\u043d\u043e \u0440\u0430\u0437\u043c\u0435\u0441\u0442\u0438\u0442\u044c 2 \u044f\u0449\u0438\u043a\u0430 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 \u0432\u043c\u0435\u0441\u0442\u043e \u043e\u0434\u043d\u043e\u0433\u043e.", aced: "\u0412 \u043a\u0430\u0436\u0434\u043e\u043c \u044f\u0449\u0438\u043a\u0435 \u043d\u0430 50% \u0431\u043e\u043b\u044c\u0448\u0435 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432." },
          },
          {
            id: "saw-massacre",
            tier: 3,
            en: { name: "Saw Massacre", basic: "Reducing the wear down of the blades on enemies by 80%.", aced: "You can now saw through shield enemies with your OVE9000 portable saw. When killing an enemy with the saw, you have a 50% chance to cause nearby enemies in a 10m radius to panic. Panic will make enemies go into short bursts of uncontrollable fear." },
            ru: { name: "\u0420\u0435\u0437\u043d\u044f \u043f\u0438\u043b\u043e\u0439", basic: "\u0418\u0437\u043d\u043e\u0441 \u043b\u0435\u0437\u0432\u0438\u0439 \u043f\u0438\u043b\u044b \u043e \u0432\u0440\u0430\u0433\u043e\u0432 \u0441\u043d\u0438\u0436\u0435\u043d \u043d\u0430 80%.", aced: "\u041f\u0438\u043b\u0430 \u043f\u0440\u043e\u043f\u0438\u043b\u0438\u0432\u0430\u0435\u0442 \u0449\u0438\u0442\u043e\u043d\u043e\u0441\u0446\u0435\u0432; \u0443\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u043f\u0438\u043b\u043e\u0439 \u0441 \u0448\u0430\u043d\u0441\u043e\u043c 50% \u0432\u044b\u0437\u044b\u0432\u0430\u0435\u0442 \u043f\u0430\u043d\u0438\u043a\u0443 \u0432 \u0440\u0430\u0434\u0438\u0443\u0441\u0435 10 \u043c." },
          },
          {
            id: "fully-loaded",
            tier: 4,
            en: { name: "Fully Loaded", basic: "Your total ammo capacity is increased by 25%.", aced: "Increases the amount of ammo you gain from ammo boxes by 75%. You also gain a 5% base chance to get a throwable from an ammo box. The base chance is increased by 1% for each ammo box you pick up that does not contain a throwable. When a throwable has been found, the chance is reset to its base value." },
            ru: { name: "\u0412\u043e\u043e\u0440\u0443\u0436\u0451\u043d \u0434\u043e \u0437\u0443\u0431\u043e\u0432", basic: "\u041e\u0431\u0449\u0438\u0439 \u0437\u0430\u043f\u0430\u0441 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 +25%.", aced: "\u041f\u0430\u0442\u0440\u043e\u043d\u044b \u0438\u0437 \u044f\u0449\u0438\u043a\u043e\u0432 +75%; 5% \u0448\u0430\u043d\u0441 \u043f\u043e\u043b\u0443\u0447\u0438\u0442\u044c \u043c\u0435\u0442\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u043f\u0440\u0435\u0434\u043c\u0435\u0442 (\u0440\u0430\u0441\u0442\u0451\u0442 \u043d\u0430 1% \u0437\u0430 \u043f\u0443\u0441\u0442\u043e\u0439 \u044f\u0449\u0438\u043a)." },
          },
        ],
      },
    ],
  },
  {
    id: "technician",
    name: { en: "Technician", ru: "\u0422\u0435\u0445\u043d\u0438\u043a" },
    accent: "#a78bfa",
    subtrees: [
      {
        id: "engineer",
        name: { en: "Engineer", ru: "\u0418\u043d\u0436\u0435\u043d\u0435\u0440" },
        skills: [
          {
            id: "third-law",
            tier: 1,
            en: { name: "Third Law", basic: "The cost of deploying a sentry gun is reduced by 5%.", aced: "Your sentry guns gain a protective shield." },
            ru: { name: "\u0422\u0440\u0435\u0442\u0438\u0439 \u0437\u0430\u043a\u043e\u043d", basic: "\u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u0442\u0443\u0440\u0435\u043b\u0438 \u0441\u043d\u0438\u0436\u0435\u043d\u0430 \u043d\u0430 5%.", aced: "\u0422\u0443\u0440\u0435\u043b\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 \u0437\u0430\u0449\u0438\u0442\u043d\u044b\u0439 \u0449\u0438\u0442." },
          },
          {
            id: "sentry-targeting",
            tier: 2,
            en: { name: "Sentry Targeting Package", basic: "Your sentry guns gain a 100% increase in accuracy.", aced: "Your sentry guns rotation speed is increased by 150%. Your sentry guns also have 50% more ammunition." },
            ru: { name: "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0430 \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u0442\u0443\u0440\u0435\u043b\u0438", basic: "\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c \u0442\u0443\u0440\u0435\u043b\u0435\u0439 +100%.", aced: "+150% \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u043f\u043e\u0432\u043e\u0440\u043e\u0442\u0430 \u0438 +50% \u043a \u0431\u043e\u0435\u0437\u0430\u043f\u0430\u0441\u0443 \u0442\u0443\u0440\u0435\u043b\u0438." },
          },
          {
            id: "eco-sentry",
            tier: 2,
            en: { name: "Eco Sentry", basic: "The cost of deploying a sentry gun is reduced by 5%.", aced: "Your sentry guns gain 150% increased health." },
            ru: { name: "\u042d\u043a\u043e-\u0442\u0443\u0440\u0435\u043b\u044c", basic: "\u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u0442\u0443\u0440\u0435\u043b\u0438 \u0441\u043d\u0438\u0436\u0435\u043d\u0430 \u0435\u0449\u0451 \u043d\u0430 5%.", aced: "\u0417\u0434\u043e\u0440\u043e\u0432\u044c\u0435 \u0442\u0443\u0440\u0435\u043b\u0438 +150%." },
          },
          {
            id: "engineering",
            tier: 3,
            en: { name: "Engineering", basic: "You can now select a less noisy version of the sentry guns, making them much less likely to be targeted by enemies.", aced: "You can now toggle AP rounds on your sentry guns, lowering the rate of fire by 75%, but increasing the damage by 250% and allowing it to pierce through enemies and shields." },
            ru: { name: "\u0418\u043d\u0436\u0435\u043d\u0435\u0440\u0438\u044f", basic: "\u0422\u0443\u0440\u0435\u043b\u044c \u043c\u043e\u0436\u043d\u043e \u043f\u0435\u0440\u0435\u0432\u0435\u0441\u0442\u0438 \u0432 \u0442\u0438\u0445\u0438\u0439 \u0440\u0435\u0436\u0438\u043c \u2014 \u0435\u0451 \u0440\u0435\u0436\u0435 \u0430\u0442\u0430\u043a\u0443\u044e\u0442.", aced: "\u0411\u0440\u043e\u043d\u0435\u0431\u043e\u0439\u043d\u044b\u0435: \u221275% \u0442\u0435\u043c\u043f, +250% \u0443\u0440\u043e\u043d, \u043f\u0440\u043e\u0431\u0438\u0432\u0430\u044e\u0442 \u0432\u0440\u0430\u0433\u043e\u0432 \u0438 \u0449\u0438\u0442\u044b." },
          },
          {
            id: "jack-of-all-trades",
            tier: 3,
            en: { name: "Jack Of All Trades", basic: "You deploy and interact with all deployables 100% faster.", aced: "You can now equip a second deployable to bring with you. If your deployable is equipped as a secondary deployable, you can only bring half of what you would bring if it was equipped as a primary deployable." },
            ru: { name: "\u041c\u0430\u0441\u0442\u0435\u0440 \u043d\u0430 \u0432\u0441\u0435 \u0440\u0443\u043a\u0438", basic: "\u0420\u0430\u0437\u0432\u0451\u0440\u0442\u044b\u0432\u0430\u043d\u0438\u0435 \u0438 \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u043d\u0438\u0435 \u0441\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u044f \u043d\u0430 100% \u0431\u044b\u0441\u0442\u0440\u0435\u0435.", aced: "\u041c\u043e\u0436\u043d\u043e \u0432\u0437\u044f\u0442\u044c \u0432\u0442\u043e\u0440\u043e\u0435 \u0441\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435 \u0441 \u043f\u043e\u043b\u043e\u0432\u0438\u043d\u043d\u044b\u043c \u0437\u0430\u043f\u0430\u0441\u043e\u043c." },
          },
          {
            id: "tower-defense",
            tier: 4,
            en: { name: "Tower Defense", basic: "You can now carry 1 extra sentry gun.", aced: "You can now carry an additional 2 extra sentry guns." },
            ru: { name: "\u0421\u0442\u043e\u0440\u043e\u0436\u0435\u0432\u0430\u044f \u0431\u0430\u0448\u043d\u044f", basic: "\u041c\u043e\u0436\u043d\u043e \u043d\u043e\u0441\u0438\u0442\u044c \u043d\u0430 1 \u0442\u0443\u0440\u0435\u043b\u044c \u0431\u043e\u043b\u044c\u0448\u0435.", aced: "\u041c\u043e\u0436\u043d\u043e \u043d\u043e\u0441\u0438\u0442\u044c \u0435\u0449\u0451 2 \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0435 \u0442\u0443\u0440\u0435\u043b\u0438." },
          },
        ],
      },
      {
        id: "breacher",
        name: { en: "Breacher", ru: "\u041c\u0430\u0441\u0442\u0435\u0440 \u043f\u0440\u043e\u043d\u0438\u043a\u043d\u043e\u0432\u0435\u043d\u0438\u044f" },
        skills: [
          {
            id: "hardware-expert",
            tier: 1,
            en: { name: "Hardware Expert", basic: "You fix drills and saws 25% faster. Decrease trip mine deploy time by 20%. Drills and saws are also silent. Civilians and guards must see the drill or saw in order to become alerted.", aced: "Gives your drills and saws a 10% chance to automatically restart after breaking." },
            ru: { name: "\u042d\u043a\u0441\u043f\u0435\u0440\u0442 \u043f\u043e \u0442\u0435\u0445\u043d\u0438\u043a\u0435", basic: "\u0420\u0435\u043c\u043e\u043d\u0442 \u0431\u0443\u0440\u043e\u0432/\u043f\u0438\u043b \u043d\u0430 25% \u0431\u044b\u0441\u0442\u0440\u0435\u0435; \u043c\u0438\u043d\u044b \u0441\u0442\u0430\u0432\u044f\u0442\u0441\u044f \u043d\u0430 20% \u0431\u044b\u0441\u0442\u0440\u0435\u0435; \u0431\u0443\u0440\u044b \u0431\u0435\u0441\u0448\u0443\u043c\u043d\u044b.", aced: "10% \u0448\u0430\u043d\u0441, \u0447\u0442\u043e \u0431\u0443\u0440 \u0438\u043b\u0438 \u043f\u0438\u043b\u0430 \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u0442\u044f\u0442\u0441\u044f \u0441\u0430\u043c\u0438 \u043f\u043e\u0441\u043b\u0435 \u043f\u043e\u043b\u043e\u043c\u043a\u0438." },
          },
          {
            id: "combat-engineering",
            tier: 2,
            en: { name: "Combat Engineering", basic: "The radius of your trip mine explosion is increase by 30%.", aced: "Your trip mine damage is increase by 50%." },
            ru: { name: "\u0412\u043e\u0435\u043d\u043d\u044b\u0439 \u0438\u043d\u0436\u0435\u043d\u0435\u0440", basic: "\u0420\u0430\u0434\u0438\u0443\u0441 \u0432\u0437\u0440\u044b\u0432\u0430 \u0440\u0430\u0441\u0442\u044f\u0436\u043a\u0438 +30%.", aced: "\u0423\u0440\u043e\u043d \u0440\u0430\u0441\u0442\u044f\u0436\u043a\u0438 +50%." },
          },
          {
            id: "drill-sergeant",
            tier: 2,
            en: { name: "Drill Sawgeant", basic: "Your drill and saw timer is decreased by 15%.", aced: "Your drill and saw timer is decreased by an additional 15%." },
            ru: { name: "\u041a\u0430\u043f\u0438\u0442\u0430\u043d \u0434\u0440\u0435\u043b\u0438", basic: "\u0412\u0440\u0435\u043c\u044f \u0440\u0430\u0431\u043e\u0442\u044b \u0431\u0443\u0440\u0430 \u0438 \u043f\u0438\u043b\u044b \u0441\u043d\u0438\u0436\u0435\u043d\u043e \u043d\u0430 15%.", aced: "\u0412\u0440\u0435\u043c\u044f \u0440\u0430\u0431\u043e\u0442\u044b \u0431\u0443\u0440\u0430 \u0438 \u043f\u0438\u043b\u044b \u0441\u043d\u0438\u0436\u0435\u043d\u043e \u0435\u0449\u0451 \u043d\u0430 15%." },
          },
          {
            id: "more-firepower",
            tier: 3,
            en: { name: "More Firepower", basic: "You gain 1 more shaped charge and 4 more trip mines.", aced: "You gain 2 more shaped charges and 7 more trip mines." },
            ru: { name: "\u0411\u043e\u043b\u044c\u0448\u0435 \u0432\u0437\u0440\u044b\u0432\u0447\u0430\u0442\u043a\u0438", basic: "+1 \u043a\u0443\u043c\u0443\u043b\u044f\u0442\u0438\u0432\u043d\u044b\u0439 \u0437\u0430\u0440\u044f\u0434 \u0438 +4 \u0440\u0430\u0441\u0442\u044f\u0436\u043a\u0438.", aced: "+2 \u043a\u0443\u043c\u0443\u043b\u044f\u0442\u0438\u0432\u043d\u044b\u0445 \u0437\u0430\u0440\u044f\u0434\u0430 \u0438 +7 \u0440\u0430\u0441\u0442\u044f\u0436\u0435\u043a." },
          },
          {
            id: "kickstarter",
            tier: 3,
            en: { name: "Kickstarter", basic: "Your drills and saws gain an additional 20% chance to automatically restart after breaking.", aced: "Enables the ability to reset a broken drill or saw with a melee attack. The ability has a 50% chance to fix the drill or saw. The ability can only be used once per time the drill or saw is broken." },
            ru: { name: "\u0421 \u043f\u043e\u043b\u043f\u0438\u043d\u043a\u0430", basic: "+20% \u0448\u0430\u043d\u0441 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e \u043f\u0435\u0440\u0435\u0437\u0430\u043f\u0443\u0441\u043a\u0430 \u0431\u0443\u0440\u0430 \u0438 \u043f\u0438\u043b\u044b.", aced: "\u0423\u0434\u0430\u0440 \u0431\u043b\u0438\u0436\u043d\u0435\u0433\u043e \u0431\u043e\u044f \u043e\u0434\u0438\u043d \u0440\u0430\u0437 \u0447\u0438\u043d\u0438\u0442 \u0431\u0443\u0440/\u043f\u0438\u043b\u0443 \u0441 \u0448\u0430\u043d\u0441\u043e\u043c 50%." },
          },
          {
            id: "fire-trap",
            tier: 4,
            en: { name: "Fire Trap", basic: "Your trip mines now spread fire around the area of detonation for 10 seconds in a 4 meter diameter.", aced: "Increases the fire effect duration by 10 seconds and increases the fire effect radius by 50%." },
            ru: { name: "\u041e\u0433\u043d\u0435\u043d\u043d\u0430\u044f \u043b\u043e\u0432\u0443\u0448\u043a\u0430", basic: "\u0420\u0430\u0441\u0442\u044f\u0436\u043a\u0438 \u043f\u043e\u0434\u0436\u0438\u0433\u0430\u044e\u0442 \u0437\u043e\u043d\u0443 \u043d\u0430 10 \u0441 \u0432 \u0434\u0438\u0430\u043c\u0435\u0442\u0440\u0435 4 \u043c.", aced: "+10 \u0441 \u043a \u0433\u043e\u0440\u0435\u043d\u0438\u044e \u0438 +50% \u043a \u0440\u0430\u0434\u0438\u0443\u0441\u0443 \u043e\u0433\u043d\u044f." },
          },
        ],
      },
      {
        id: "oppressor",
        name: { en: "Oppressor", ru: "\u041f\u0440\u0438\u0442\u0435\u0441\u043d\u0438\u0442\u0435\u043b\u044c" },
        skills: [
          {
            id: "steady-grip",
            tier: 1,
            en: { name: "Steady Grip", basic: "You gain 8 weapon accuracy.", aced: "You gain 16 weapon stability." },
            ru: { name: "\u041c\u0451\u0440\u0442\u0432\u0430\u044f \u0445\u0432\u0430\u0442\u043a\u0430", basic: "\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c \u043e\u0440\u0443\u0436\u0438\u044f +8.", aced: "\u0423\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u043e\u0441\u0442\u044c \u043e\u0440\u0443\u0436\u0438\u044f +16." },
          },
          {
            id: "heavy-impact",
            tier: 2,
            en: { name: "Heavy Impact", basic: "Your shots have a 5% chance to stagger all enemies except Bulldozers and Captain Winters.", aced: "Increase your stagger chance to 20%." },
            ru: { name: "\u041d\u043e\u043a\u0430\u0443\u0442\u0438\u0440\u0443\u044e\u0449\u0438\u0435 \u0432\u044b\u0441\u0442\u0440\u0435\u043b\u044b", basic: "\u0412\u044b\u0441\u0442\u0440\u0435\u043b\u044b \u0441 \u0448\u0430\u043d\u0441\u043e\u043c 5% \u043e\u0433\u043b\u0443\u0448\u0430\u044e\u0442 \u0432\u0441\u0435\u0445 \u0432\u0440\u0430\u0433\u043e\u0432, \u043a\u0440\u043e\u043c\u0435 Bulldozer \u0438 Captain Winters.", aced: "\u0428\u0430\u043d\u0441 \u043e\u0433\u043b\u0443\u0448\u0435\u043d\u0438\u044f \u043f\u043e\u0432\u044b\u0448\u0430\u0435\u0442\u0441\u044f \u0434\u043e 20%." },
          },
          {
            id: "fire-control",
            tier: 2,
            en: { name: "Fire Control", basic: "You gain 12 weapon accuracy while firing from the hip.", aced: "Your accuracy penalty is decreased by 20% when shooting while moving." },
            ru: { name: "\u0422\u043e\u0447\u043d\u044b\u0439 \u0441\u0442\u0440\u0435\u043b\u043e\u043a", basic: "\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c \u043f\u0440\u0438 \u0441\u0442\u0440\u0435\u043b\u044c\u0431\u0435 \u043e\u0442 \u0431\u0435\u0434\u0440\u0430 +12.", aced: "\u0428\u0442\u0440\u0430\u0444 \u043a \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u043f\u0440\u0438 \u0441\u0442\u0440\u0435\u043b\u044c\u0431\u0435 \u0432 \u0434\u0432\u0438\u0436\u0435\u043d\u0438\u0438 \u0441\u043d\u0438\u0436\u0435\u043d \u043d\u0430 20%." },
          },
          {
            id: "lock-n-load",
            tier: 3,
            en: { name: "Lock N' Load", basic: "You can now hip-fire with your weapons while sprinting.", aced: "Killing 2 enemies with SMGs, LMGs, Assault Rifles or Special Weapons set on automatic fire mode will increase your next reload speed by up to 100%. This bonus is reduced by 1% for each bullet above 20 in the total magazine size, down to a minimum of 40% reload speed increase." },
            ru: { name: "\u041e\u0440\u0443\u0436\u0438\u0435 \u043a \u0431\u043e\u044e", basic: "\u041c\u043e\u0436\u043d\u043e \u0441\u0442\u0440\u0435\u043b\u044f\u0442\u044c \u043e\u0442 \u0431\u0435\u0434\u0440\u0430 \u043d\u0430 \u0431\u0435\u0433\u0443.", aced: "\u0423\u0431\u0438\u0439\u0441\u0442\u0432\u043e 2 \u0432\u0440\u0430\u0433\u043e\u0432 \u0438\u0437 \u041f\u041f, \u043f\u0443\u043b\u0435\u043c\u0451\u0442\u043e\u0432, \u0448\u0442\u0443\u0440\u043c\u043e\u0432\u044b\u0445 \u0432\u0438\u043d\u0442\u043e\u0432\u043e\u043a \u0438\u043b\u0438 \u0441\u043f\u0435\u0446\u043e\u0440\u0443\u0436\u0438\u044f \u0432 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u043c \u0440\u0435\u0436\u0438\u043c\u0435 \u0443\u0441\u043a\u043e\u0440\u044f\u0435\u0442 \u0441\u043b\u0435\u0434\u0443\u044e\u0449\u0443\u044e \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0443 \u0434\u043e 100% (\u0441\u043d\u0438\u0436\u0430\u0435\u0442\u0441\u044f \u043d\u0430 1% \u0437\u0430 \u043a\u0430\u0436\u0434\u044b\u0439 \u043f\u0430\u0442\u0440\u043e\u043d \u0441\u0432\u0435\u0440\u0445 20 \u0432 \u043c\u0430\u0433\u0430\u0437\u0438\u043d\u0435, \u043c\u0438\u043d\u0438\u043c\u0443\u043c 40%)." },
          },
          {
            id: "surefire",
            tier: 3,
            en: { name: "Surefire", basic: "Your SMGs, LMGs and Assault Rifles gain 15 more bullets in their magazine. This does not affect the \"Lock n' Load\" Ace skill.", aced: "Your ranged weapons can now pierce through enemy body armor." },
            ru: { name: "\u0428\u043a\u0432\u0430\u043b\u044c\u043d\u044b\u0439 \u043e\u0433\u043e\u043d\u044c", basic: "\u041f\u041f, \u043f\u0443\u043b\u0435\u043c\u0451\u0442\u044b \u0438 \u0448\u0442\u0443\u0440\u043c\u043e\u0432\u044b\u0435 \u0432\u0438\u043d\u0442\u043e\u0432\u043a\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 +15 \u043f\u0430\u0442\u0440\u043e\u043d\u043e\u0432 \u0432 \u043c\u0430\u0433\u0430\u0437\u0438\u043d\u0435. \u041d\u0435 \u0432\u043b\u0438\u044f\u0435\u0442 \u043d\u0430 \u041f\u0420\u041e \u00ab\u041e\u0440\u0443\u0436\u0438\u0435 \u043a \u0431\u043e\u044e\u00bb.", aced: "\u0414\u0430\u043b\u044c\u043d\u043e\u0431\u043e\u0439\u043d\u043e\u0435 \u043e\u0440\u0443\u0436\u0438\u0435 \u043f\u0440\u043e\u0431\u0438\u0432\u0430\u0435\u0442 \u0431\u0440\u043e\u043d\u044e \u0432\u0440\u0430\u0433\u043e\u0432." },
          },
          {
            id: "body-expertise",
            tier: 4,
            en: { name: "Body Expertise", basic: "30% from the bonus headshot damage is permanently applied to hitting enemies on the body. This skill is only activated by SMGs, LMGs, Assault Rifles or Special Weapons fired in automatic fire mode.", aced: "90% from the bonus headshot damage is permanently applied to hitting enemies on the body. This skill is only activated by SMGs, LMGs, Assault Rifles or Special Weapons fired in automatic fire mode." },
            ru: { name: "\u0425\u0438\u0440\u0443\u0440\u0433\u0438\u0447\u0435\u0441\u043a\u0430\u044f \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u044c", basic: "30% \u0431\u043e\u043d\u0443\u0441\u043d\u043e\u0433\u043e \u0443\u0440\u043e\u043d\u0430 \u0432 \u0433\u043e\u043b\u043e\u0432\u0443 \u043f\u0440\u0438\u043c\u0435\u043d\u044f\u0435\u0442\u0441\u044f \u043f\u0440\u0438 \u043f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0438 \u0432 \u0442\u0435\u043b\u043e. \u0420\u0430\u0431\u043e\u0442\u0430\u0435\u0442 \u0442\u043e\u043b\u044c\u043a\u043e \u0441 \u041f\u041f, \u043f\u0443\u043b\u0435\u043c\u0451\u0442\u0430\u043c\u0438, \u0448\u0442\u0443\u0440\u043c\u043e\u0432\u044b\u043c\u0438 \u0432\u0438\u043d\u0442\u043e\u0432\u043a\u0430\u043c\u0438 \u0438 \u0441\u043f\u0435\u0446\u043e\u0440\u0443\u0436\u0438\u0435\u043c \u0432 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u043c \u0440\u0435\u0436\u0438\u043c\u0435.", aced: "90% \u0431\u043e\u043d\u0443\u0441\u043d\u043e\u0433\u043e \u0443\u0440\u043e\u043d\u0430 \u0432 \u0433\u043e\u043b\u043e\u0432\u0443 \u043f\u0440\u0438\u043c\u0435\u043d\u044f\u0435\u0442\u0441\u044f \u043f\u0440\u0438 \u043f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0438 \u0432 \u0442\u0435\u043b\u043e." },
          },
        ],
      },
    ],
  },
  {
    id: "ghost",
    name: { en: "Ghost", ru: "\u041f\u0440\u0438\u0437\u0440\u0430\u043a" },
    accent: "#34d399",
    subtrees: [
      {
        id: "shinobi",
        name: { en: "Shinobi", ru: "\u0428\u0438\u043d\u043e\u0431\u0438" },
        skills: [
          {
            id: "chameleon",
            tier: 1,
            en: { name: "Chameleon", basic: "Increases the time before you start getting detected by 25% while in casing mode. You can also mark enemies while in casing mode.", aced: "You can pick up items while in casing mode. You also gain 30% more value to items and cash that you pick up." },
            ru: { name: "\u0425\u0430\u043c\u0435\u043b\u0435\u043e\u043d", basic: "\u041d\u0430 25% \u0431\u043e\u043b\u044c\u0448\u0435 \u0432\u0440\u0435\u043c\u0435\u043d\u0438 \u0434\u043e \u043e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u0438\u044f \u0432 \u0440\u0435\u0436\u0438\u043c\u0435 \u0440\u0430\u0437\u0432\u0435\u0434\u043a\u0438; \u043c\u043e\u0436\u043d\u043e \u043c\u0435\u0442\u0438\u0442\u044c \u0446\u0435\u043b\u0438.", aced: "\u041c\u043e\u0436\u043d\u043e \u043f\u043e\u0434\u0431\u0438\u0440\u0430\u0442\u044c \u043f\u0440\u0435\u0434\u043c\u0435\u0442\u044b \u0432 \u0440\u0430\u0437\u0432\u0435\u0434\u043a\u0435; +30% \u043a \u0446\u0435\u043d\u043d\u043e\u0441\u0442\u0438 \u0434\u043e\u0431\u044b\u0447\u0438." },
          },
          {
            id: "cleaner",
            tier: 2,
            en: { name: "Cleaner", basic: "You gain 1 additional body bag in your inventory. Also increases the body bag inventory space to 3 from 2.", aced: "You gain the ability to place 2 body bag cases." },
            ru: { name: "\u0427\u0438\u0441\u0442\u0438\u043b\u044c\u0449\u0438\u043a", basic: "+1 \u043c\u0435\u0448\u043e\u043a \u0434\u043b\u044f \u0442\u0435\u043b; \u0432\u043c\u0435\u0441\u0442\u0438\u043c\u043e\u0441\u0442\u044c \u2014 3.", aced: "\u041c\u043e\u0436\u043d\u043e \u0440\u0430\u0437\u0432\u0435\u0440\u043d\u0443\u0442\u044c 2 \u043a\u043e\u043d\u0442\u0435\u0439\u043d\u0435\u0440\u0430 \u0434\u043b\u044f \u0442\u0435\u043b." },
          },
          {
            id: "sixth-sense",
            tier: 2,
            en: { name: "Sixth Sense", basic: "You gain the ability to automatically mark enemies within a 10 meter radius around you after standing still for 3.5 seconds while in stealth.", aced: "You gain access to all insider assets. Cleaning costs after killing a civilian is reduced by 75%." },
            ru: { name: "\u0428\u0435\u0441\u0442\u043e\u0435 \u0447\u0443\u0432\u0441\u0442\u0432\u043e", basic: "\u041f\u043e\u0441\u043b\u0435 3.5 \u0441 \u043d\u0435\u043f\u043e\u0434\u0432\u0438\u0436\u043d\u043e\u0441\u0442\u0438 \u0432 \u0441\u0442\u0435\u043b\u0441\u0435 \u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u043c\u0435\u0442\u0438\u0442 \u0432\u0440\u0430\u0433\u043e\u0432 \u0432 \u0440\u0430\u0434\u0438\u0443\u0441\u0435 10 \u043c.", aced: "\u0414\u043e\u0441\u0442\u0443\u043f \u043a\u043e \u0432\u0441\u0435\u043c \u0432\u043d\u0443\u0442\u0440\u0435\u043d\u043d\u0438\u043c \u0430\u043a\u0442\u0438\u0432\u0430\u043c; \u0448\u0442\u0440\u0430\u0444 \u0437\u0430 \u0443\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u0433\u0440\u0430\u0436\u0434\u0430\u043d\u0441\u043a\u043e\u0433\u043e \u221275%." },
          },
          {
            id: "nimble",
            tier: 3,
            en: { name: "Nimble", basic: "You gain the ability to disable 1 camera from detecting you and your crew. Effect lasts for 25 seconds.", aced: "You lockpick 100% faster. You also gain the ability to lockpick safes." },
            ru: { name: "\u041b\u043e\u0432\u043a\u0438\u0435 \u043f\u0430\u043b\u044c\u0447\u0438\u043a\u0438", basic: "\u041e\u0442\u043a\u043b\u044e\u0447\u0430\u0435\u0442\u0435 \u043e\u0434\u043d\u0443 \u043a\u0430\u043c\u0435\u0440\u0443 \u043d\u0430 25 \u0441.", aced: "\u0412\u0437\u043b\u043e\u043c \u043e\u0442\u043c\u044b\u0447\u043a\u043e\u0439 \u043d\u0430 100% \u0431\u044b\u0441\u0442\u0440\u0435\u0435, \u0432\u043a\u043b\u044e\u0447\u0430\u044f \u0441\u0435\u0439\u0444\u044b." },
          },
          {
            id: "ecm-overdrive",
            tier: 3,
            en: { name: "ECM Overdrive", basic: "Your ECM jammer and feedback duration is increased by 25%.", aced: "Your ECM jammer can now also be used to open certain electronic doors." },
            ru: { name: "\u041f\u0435\u0440\u0435\u0433\u0440\u0443\u0437\u043a\u0430", basic: "\u0414\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u0420\u042d\u0411 \u0438 \u043e\u0431\u0440\u0430\u0442\u043d\u043e\u0439 \u0441\u0432\u044f\u0437\u0438 +25%.", aced: "\u0420\u042d\u0411 \u043c\u043e\u0436\u0435\u0442 \u043e\u0442\u043a\u0440\u044b\u0432\u0430\u0442\u044c \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u044b\u0435 \u0434\u0432\u0435\u0440\u0438." },
          },
          {
            id: "ecm-specialist",
            tier: 4,
            en: { name: "ECM Specialist", basic: "You can now place 2 ECM jammers instead of just one.", aced: "The ECM jammer duration is increased by an additional 25% and the ECM feedback duration lasts 25% longer. Pagers are delayed by the ECM jammer." },
            ru: { name: "\u0421\u043f\u0435\u0446\u0438\u0430\u043b\u0438\u0441\u0442 \u0433\u0435\u043d\u0435\u0440\u0430\u0442\u043e\u0440\u0430 \u043f\u043e\u043c\u0435\u0445", basic: "\u041c\u043e\u0436\u043d\u043e \u0440\u0430\u0437\u0432\u0435\u0440\u043d\u0443\u0442\u044c 2 \u0420\u042d\u0411-\u0433\u043b\u0443\u0448\u0438\u043b\u043a\u0438 \u0432\u043c\u0435\u0441\u0442\u043e \u043e\u0434\u043d\u043e\u0439.", aced: "+25% \u043a \u0434\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u0438; \u0433\u043b\u0443\u0448\u0438\u043b\u043a\u0430 \u0437\u0430\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u043f\u0435\u0439\u0434\u0436\u0435\u0440\u044b." },
          },
        ],
      },
      {
        id: "artful-dodger",
        name: { en: "Artful Dodger", ru: "\u041d\u0435\u0443\u043b\u043e\u0432\u0438\u043c\u044b\u0439" },
        skills: [
          {
            id: "duck-and-cover",
            tier: 1,
            en: { name: "Duck And Cover", basic: "Your stamina starts regenerating 25% earlier and 25% faster. You also sprint 25% faster.", aced: "You have a 10% increased chance to dodge while sprinting. You gain 15% chance to dodge while ziplining." },
            ru: { name: "\u041f\u0440\u0438\u0433\u043d\u0438\u0441\u044c \u0438 \u043f\u0440\u0438\u043a\u0440\u043e\u0439\u0441\u044f", basic: "\u0412\u044b\u043d\u043e\u0441\u043b\u0438\u0432\u043e\u0441\u0442\u044c \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u0430\u0432\u043b\u0438\u0432\u0430\u0435\u0442\u0441\u044f \u0440\u0430\u043d\u044c\u0448\u0435 \u0438 \u043d\u0430 25% \u0431\u044b\u0441\u0442\u0440\u0435\u0435; \u0431\u0435\u0433 +25%.", aced: "+10% \u043a \u0443\u043a\u043b\u043e\u043d\u0435\u043d\u0438\u044e \u043d\u0430 \u0431\u0435\u0433\u0443; +15% \u043d\u0430 \u0442\u0440\u043e\u0441\u0430\u0445." },
          },
          {
            id: "parkour",
            tier: 2,
            en: { name: "Parkour", basic: "You gain 10% additional movement speed and 20% increased speed while climbing ladders.", aced: "You gain the ability to sprint in any direction. Run and reload - you can reload your weapons while sprinting." },
            ru: { name: "\u041f\u0430\u0440\u043a\u0443\u0440", basic: "+10% \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u043f\u0435\u0440\u0435\u0434\u0432\u0438\u0436\u0435\u043d\u0438\u044f \u0438 +20% \u043a \u043b\u0430\u0437\u0430\u043d\u0438\u044e \u043f\u043e \u043b\u0435\u0441\u0442\u043d\u0438\u0446\u0430\u043c.", aced: "\u0411\u0435\u0433 \u0432 \u043b\u044e\u0431\u043e\u043c \u043d\u0430\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0438; \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 \u043d\u0430 \u0431\u0435\u0433\u0443." },
          },
          {
            id: "inner-pockets",
            tier: 2,
            en: { name: "Inner Pockets", basic: "Increases the concealment of melee weapons by 2.", aced: "Increases the concealment of all ballistic vests by 4." },
            ru: { name: "\u0413\u043b\u0443\u0431\u043e\u043a\u0438\u0435 \u043a\u0430\u0440\u043c\u0430\u043d\u044b", basic: "+2 \u043a \u0441\u043a\u0440\u044b\u0442\u043d\u043e\u0441\u0442\u0438 \u043e\u0440\u0443\u0436\u0438\u044f \u0431\u043b\u0438\u0436\u043d\u0435\u0433\u043e \u0431\u043e\u044f.", aced: "+4 \u043a \u0441\u043a\u0440\u044b\u0442\u043d\u043e\u0441\u0442\u0438 \u0432\u0441\u0435\u0445 \u0431\u0440\u043e\u043d\u0435\u0436\u0438\u043b\u0435\u0442\u043e\u0432." },
          },
          {
            id: "dire-need",
            tier: 3,
            en: { name: "Dire Need", basic: "When your armor breaks, the first shot on every enemy will cause that enemy to stagger. This effect ends when your armor recovers.", aced: "The effect persists for 6 seconds after your armor has recovered." },
            ru: { name: "\u041f\u0430\u043d\u0438\u0447\u0435\u0441\u043a\u0430\u044f \u0430\u0442\u0430\u043a\u0430", basic: "\u041a\u043e\u0433\u0434\u0430 \u0431\u0440\u043e\u043d\u044f \u043b\u043e\u043c\u0430\u0435\u0442\u0441\u044f, \u043f\u0435\u0440\u0432\u044b\u0439 \u0432\u044b\u0441\u0442\u0440\u0435\u043b \u043f\u043e \u043a\u0430\u0436\u0434\u043e\u043c\u0443 \u0432\u0440\u0430\u0433\u0443 \u0435\u0433\u043e \u0448\u0430\u0442\u0430\u0435\u0442.", aced: "\u042d\u0444\u0444\u0435\u043a\u0442 \u0441\u043e\u0445\u0440\u0430\u043d\u044f\u0435\u0442\u0441\u044f 6 \u0441 \u043f\u043e\u0441\u043b\u0435 \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0431\u0440\u043e\u043d\u0438." },
          },
          {
            id: "shockproof",
            tier: 3,
            en: { name: "Shockproof", basic: "When tased, the shock effect has a 30% chance to backfire on the Taser, knocking them back.", aced: "When tased, you are able to free yourself from the taser interacting with it within 2 seconds of getting tased." },
            ru: { name: "\u0417\u0430\u0437\u0435\u043c\u043b\u0451\u043d\u043d\u044b\u0439", basic: "30% \u0448\u0430\u043d\u0441, \u0447\u0442\u043e \u0448\u043e\u043a \u0442\u0430\u0437\u0435\u0440\u0430 \u0443\u0434\u0430\u0440\u0438\u0442 \u043e\u0431\u0440\u0430\u0442\u043d\u043e \u0438 \u043e\u0442\u0431\u0440\u043e\u0441\u0438\u0442 \u0435\u0433\u043e.", aced: "\u041e\u0441\u0432\u043e\u0431\u043e\u0436\u0434\u0430\u0435\u0442\u0435\u0441\u044c \u043e\u0442 \u0442\u0430\u0437\u0435\u0440\u0430 \u0432\u0437\u0430\u0438\u043c\u043e\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435\u043c \u0432 \u0442\u0435\u0447\u0435\u043d\u0438\u0435 2 \u0441." },
          },
          {
            id: "sneaky-bastard",
            tier: 4,
            en: { name: "Sneaky Bastard", basic: "You gain a 1% dodge chance for every 3 points of concealment under 35 up to 10%.", aced: "You gain a 1% dodge chance for every 1 point of concealment under 35 up to 10%." },
            ru: { name: "\u041f\u043e\u0434\u043b\u044b\u0439 \u0443\u0431\u043b\u044e\u0434\u043e\u043a", basic: "+1% \u043a \u0443\u043a\u043b\u043e\u043d\u0435\u043d\u0438\u044e \u0437\u0430 \u043a\u0430\u0436\u0434\u044b\u0435 3 \u0435\u0434\u0438\u043d\u0438\u0446\u044b \u0440\u0438\u0441\u043a\u0430 \u043d\u0438\u0436\u0435 35 (\u0434\u043e 10%).", aced: "+1% \u043a \u0443\u043a\u043b\u043e\u043d\u0435\u043d\u0438\u044e \u0437\u0430 \u043a\u0430\u0436\u0434\u0443\u044e \u0435\u0434\u0438\u043d\u0438\u0446\u0443 \u0440\u0438\u0441\u043a\u0430 \u043d\u0438\u0436\u0435 35 (\u0434\u043e 10%)." },
          },
        ],
      },
      {
        id: "silent-killer",
        name: { en: "Silent Killer", ru: "\u0411\u0435\u0441\u0448\u0443\u043c\u043d\u044b\u0439 \u0443\u0431\u0438\u0439\u0446\u0430" },
        skills: [
          {
            id: "second-wind",
            tier: 1,
            en: { name: "Second Wind", basic: "When your armor breaks your movement speed is increase by 30% for 5 seconds.", aced: "This effect also applies to your crew when triggered." },
            ru: { name: "\u0412\u0442\u043e\u0440\u043e\u0435 \u0434\u044b\u0445\u0430\u043d\u0438\u0435", basic: "\u041a\u043e\u0433\u0434\u0430 \u0431\u0440\u043e\u043d\u044f \u043b\u043e\u043c\u0430\u0435\u0442\u0441\u044f, \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u044c +30% \u043d\u0430 5 \u0441.", aced: "\u042d\u0444\u0444\u0435\u043a\u0442 \u0442\u0430\u043a\u0436\u0435 \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442 \u0432\u0430\u0448\u0430 \u043a\u043e\u043c\u0430\u043d\u0434\u0430." },
          },
          {
            id: "optical-illusions",
            tier: 2,
            en: { name: "Optical Illusions", basic: "You are 35% less likely to be targeted by enemies.", aced: "You gain 1 concealment for each silenced weapon you equip and reduces the concealment penalty of silencers by 2." },
            ru: { name: "\u041e\u043f\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u0438\u043b\u043b\u044e\u0437\u0438\u0438", basic: "\u0412\u0430\u0441 \u043d\u0430 35% \u0440\u0435\u0436\u0435 \u0432\u044b\u0431\u0438\u0440\u0430\u044e\u0442 \u0446\u0435\u043b\u044c\u044e.", aced: "+1 \u043a \u0441\u043a\u0440\u044b\u0442\u043d\u043e\u0441\u0442\u0438 \u0437\u0430 \u043a\u0430\u0436\u0434\u043e\u0435 \u043e\u0440\u0443\u0436\u0438\u0435 \u0441 \u0433\u043b\u0443\u0448\u0438\u0442\u0435\u043b\u0435\u043c; \u0448\u0442\u0440\u0430\u0444 \u0433\u043b\u0443\u0448\u0438\u0442\u0435\u043b\u044f \u22122." },
          },
          {
            id: "the-professional",
            tier: 2,
            en: { name: "The Professional", basic: "You gain 8 weapon stability and 100% snap to zoom speed increase with silenced weapons.", aced: "You gain 12 weapon accuracy with silenced weapons." },
            ru: { name: "\u041f\u0440\u043e\u0444\u0435\u0441\u0441\u0438\u043e\u043d\u0430\u043b", basic: "+8 \u043a \u0443\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u043e\u0441\u0442\u0438 \u0438 100% \u043a \u0432\u0441\u043a\u0438\u0434\u044b\u0432\u0430\u043d\u0438\u044e \u043f\u0440\u0438\u0446\u0435\u043b\u0430 \u0441 \u0433\u043b\u0443\u0448\u0438\u0442\u0435\u043b\u0435\u043c.", aced: "+12 \u043a \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u043e\u0440\u0443\u0436\u0438\u044f \u0441 \u0433\u043b\u0443\u0448\u0438\u0442\u0435\u043b\u0435\u043c." },
          },
          {
            id: "low-blow",
            tier: 3,
            en: { name: "Low Blow", basic: "You gain a 3% critical hit chance for every 3 points of concealment under 35 up to 30%.", aced: "You gain 3% critical hit chance for every 1 point of concealment under 35 up to 30%." },
            ru: { name: "\u041d\u0438\u0436\u0435 \u043f\u043e\u044f\u0441\u0430", basic: "+3% \u0448\u0430\u043d\u0441 \u043a\u0440\u0438\u0442\u0430 \u0437\u0430 \u043a\u0430\u0436\u0434\u044b\u0435 3 \u0435\u0434\u0438\u043d\u0438\u0446\u044b \u0440\u0438\u0441\u043a\u0430 \u043d\u0438\u0436\u0435 35 (\u0434\u043e 30%).", aced: "+3% \u0448\u0430\u043d\u0441 \u043a\u0440\u0438\u0442\u0430 \u0437\u0430 \u043a\u0430\u0436\u0434\u0443\u044e \u0435\u0434\u0438\u043d\u0438\u0446\u0443 \u0440\u0438\u0441\u043a\u0430 \u043d\u0438\u0436\u0435 35 (\u0434\u043e 30%)." },
          },
          {
            id: "high-value-target",
            tier: 3,
            en: { name: "High Value Target", basic: "Enemies you mark take 15% more damage.", aced: "Enemies you mark take an additional 50% damage when further away than 10 meters. Increases the duration of marked enemies by 100% and you can now mark specials by aiming at them with any weapon." },
            ru: { name: "\u041f\u0440\u0438\u043e\u0440\u0438\u0442\u0435\u0442\u043d\u0430\u044f \u0446\u0435\u043b\u044c", basic: "\u041e\u0442\u043c\u0435\u0447\u0435\u043d\u043d\u044b\u0435 \u0432\u0430\u043c\u0438 \u0432\u0440\u0430\u0433\u0438 \u043f\u043e\u043b\u0443\u0447\u0430\u044e\u0442 +15% \u0443\u0440\u043e\u043d\u0430.", aced: "+50% \u0443\u0440\u043e\u043d\u0430 \u0434\u0430\u043b\u0435\u0435 10 \u043c; \u043c\u0435\u0442\u043a\u0438 \u0434\u043b\u044f\u0442\u0441\u044f \u043d\u0430 100% \u0434\u043e\u043b\u044c\u0448\u0435; \u043c\u043e\u0436\u043d\u043e \u043c\u0435\u0442\u0438\u0442\u044c \u0441\u043f\u0435\u0446\u043e\u0432." },
          },
          {
            id: "unseen-strike",
            tier: 4,
            en: { name: "Unseen Strike", basic: "If you do not lose any armor or health for 4 seconds, you gain 35% critical hit chance for 6 seconds.", aced: "The critical hit chance duration is increased to 18 seconds." },
            ru: { name: "\u0418\u0441\u043f\u043e\u0434\u0442\u0438\u0448\u043a\u0430", basic: "\u041f\u043e\u0441\u043b\u0435 4 \u0441 \u0431\u0435\u0437 \u0443\u0440\u043e\u043d\u0430 \u2014 35% \u0448\u0430\u043d\u0441 \u043a\u0440\u0438\u0442\u0430 \u043d\u0430 6 \u0441.", aced: "\u0414\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u043a\u0440\u0438\u0442\u0430 \u043f\u043e\u0432\u044b\u0448\u0435\u043d\u0430 \u0434\u043e 18 \u0441." },
          },
        ],
      },
    ],
  },
  {
    id: "fugitive",
    name: { en: "Fugitive", ru: "\u0411\u0435\u0433\u043b\u0435\u0446" },
    accent: "#fb7185",
    subtrees: [
      {
        id: "gunslinger",
        name: { en: "Gunslinger", ru: "\u0421\u0442\u0440\u0435\u043b\u043e\u043a" },
        skills: [
          {
            id: "equilibrium",
            tier: 1,
            en: { name: "Equilibrium", basic: "Decreases the time it takes to draw and holster pistols by 33%.", aced: "You gain a 8 weapon accuracy with pistols." },
            ru: { name: "\u042d\u043a\u0432\u0438\u043b\u0438\u0431\u0440\u0438\u0443\u043c", basic: "\u0414\u043e\u0441\u0442\u0430\u0451\u0442\u0435 \u0438 \u0443\u0431\u0438\u0440\u0430\u0435\u0442\u0435 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u044b \u043d\u0430 33% \u0431\u044b\u0441\u0442\u0440\u0435\u0435.", aced: "+8 \u043a \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432." },
          },
          {
            id: "gun-nut",
            tier: 2,
            en: { name: "Gun Nut", basic: "Your pistol magazine sizes are increased by 5 bullets.", aced: "You gain a 50% increased rate of fire with pistols." },
            ru: { name: "\u0424\u0430\u043d\u0430\u0442 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432", basic: "+5 \u043a \u043c\u0430\u0433\u0430\u0437\u0438\u043d\u0443 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432.", aced: "+50% \u043a \u0442\u0435\u043c\u043f\u0443 \u0441\u0442\u0440\u0435\u043b\u044c\u0431\u044b \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432." },
          },
          {
            id: "akimbo",
            tier: 2,
            en: { name: "Akimbo", basic: "Your Akimbo weapons' stability penalty is reduced by 8.", aced: "Your Akimbo weapons' stability penalty is reduced by an additional 8 and they also have a 50% increased ammo capacity." },
            ru: { name: "\u041f\u0430\u0440\u043d\u043e\u0435 \u043e\u0440\u0443\u0436\u0438\u0435", basic: "\u0428\u0442\u0440\u0430\u0444 \u0443\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u043e\u0441\u0442\u0438 \u0430\u043a\u0438\u043c\u0431\u043e \u0441\u043d\u0438\u0436\u0435\u043d \u043d\u0430 8.", aced: "\u0428\u0442\u0440\u0430\u0444 \u0441\u043d\u0438\u0436\u0435\u043d \u0435\u0449\u0451 \u043d\u0430 8; +50% \u043a \u0431\u043e\u0435\u0437\u0430\u043f\u0430\u0441\u0443." },
          },
          {
            id: "one-handed-talent",
            tier: 3,
            en: { name: "One Handed Talent", basic: "The base damage of all pistols is increased by 5.", aced: "The base damage of all pistols is increased by an additional 10 damage." },
            ru: { name: "\u041e\u0434\u043d\u043e\u0440\u0443\u043a\u0438\u0439 \u0431\u0430\u043d\u0434\u0438\u0442", basic: "+5 \u043a \u0431\u0430\u0437\u043e\u0432\u043e\u043c\u0443 \u0443\u0440\u043e\u043d\u0443 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432.", aced: "\u0411\u0430\u0437\u043e\u0432\u044b\u0439 \u0443\u0440\u043e\u043d \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432 \u043f\u043e\u0432\u044b\u0448\u0435\u043d \u0435\u0449\u0451 \u043d\u0430 10." },
          },
          {
            id: "desperado",
            tier: 3,
            en: { name: "Desperado", basic: "Each successful pistol hit gives you a 10% increased accuracy bonus for 10 seconds and can stack 4 times.", aced: "You reload all pistols 50% faster." },
            ru: { name: "\u041e\u0442\u0447\u0430\u044f\u043d\u043d\u044b\u0439", basic: "\u041a\u0430\u0436\u0434\u043e\u0435 \u043f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0435 \u0438\u0437 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u0430 \u0434\u0430\u0451\u0442 +10% \u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438 \u043d\u0430 10 \u0441, \u0434\u043e 4 \u0440\u0430\u0437.", aced: "\u041f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u043e\u0432 \u043d\u0430 50% \u0431\u044b\u0441\u0442\u0440\u0435\u0435." },
          },
          {
            id: "trigger-happy",
            tier: 4,
            en: { name: "Trigger Happy", basic: "For every hit with a pistol you gain 120% damage boost that lasts for 2 seconds. Stacks up to 1 times.", aced: "Increases the damage boost duration to 4 seconds." },
            ru: { name: "\u041d\u0435\u0443\u0434\u0435\u0440\u0436\u0438\u043c\u044b\u0439 \u0441\u0442\u0440\u0435\u043b\u043e\u043a", basic: "\u041f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u044f \u0438\u0437 \u043f\u0438\u0441\u0442\u043e\u043b\u0435\u0442\u0430 \u0434\u0430\u044e\u0442 +120% \u0443\u0440\u043e\u043d\u0430 \u043d\u0430 2 \u0441.", aced: "\u0414\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u0431\u043e\u043d\u0443\u0441\u0430 \u043f\u043e\u0432\u044b\u0448\u0435\u043d\u0430 \u0434\u043e 4 \u0441." },
          },
        ],
      },
      {
        id: "revenant",
        name: { en: "Revenant", ru: "\u0412\u044b\u0436\u0438\u0432\u0448\u0438\u0439" },
        skills: [
          {
            id: "nine-lives",
            tier: 1,
            en: { name: "Nine Lives", basic: "You gain a 50% increase to bleedout health.", aced: "You gain the ability to get downed 1 more time before going into custody." },
            ru: { name: "\u0414\u0435\u0432\u044f\u0442\u044c \u0436\u0438\u0437\u043d\u0435\u0439", basic: "+50% \u043a \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044e \u0432 \u0441\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0438 \u00ab\u043a\u0440\u043e\u0432\u043e\u0442\u0435\u0447\u0435\u043d\u0438\u0435\u00bb.", aced: "\u041c\u043e\u0436\u043d\u043e \u0443\u043f\u0430\u0441\u0442\u044c \u0435\u0449\u0451 \u043e\u0434\u0438\u043d \u0440\u0430\u0437 \u0434\u043e \u0430\u0440\u0435\u0441\u0442\u0430." },
          },
          {
            id: "running-from-death",
            tier: 2,
            en: { name: "Running From Death", basic: "You reload and swap weapons 100% faster for 10 seconds after being revived.", aced: "You move 30% faster for 10 seconds after being revived." },
            ru: { name: "\u0423\u0431\u0435\u0433\u0430\u044f \u043e\u0442 \u0441\u043c\u0435\u0440\u0442\u0438", basic: "\u041f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0430 \u0438 \u0441\u043c\u0435\u043d\u0430 \u043e\u0440\u0443\u0436\u0438\u044f \u043d\u0430 100% \u0431\u044b\u0441\u0442\u0440\u0435\u0435 10 \u0441 \u043f\u043e\u0441\u043b\u0435 \u043f\u043e\u0434\u044a\u0451\u043c\u0430.", aced: "\u0421\u043a\u043e\u0440\u043e\u0441\u0442\u044c +30% \u043d\u0430 10 \u0441 \u043f\u043e\u0441\u043b\u0435 \u043f\u043e\u0434\u044a\u0451\u043c\u0430." },
          },
          {
            id: "up-you-go",
            tier: 2,
            en: { name: "Up You Go", basic: "You take 30% less damage for 10 seconds after being revived.", aced: "You receive 40% more health when revived." },
            ru: { name: "\u041f\u0440\u043e\u0441\u043d\u0438\u0441\u044c \u0438 \u043f\u043e\u0439", basic: "\u221230% \u0443\u0440\u043e\u043d\u0430 10 \u0441 \u043f\u043e\u0441\u043b\u0435 \u043f\u043e\u0434\u044a\u0451\u043c\u0430.", aced: "\u041f\u0440\u0438 \u043f\u043e\u0434\u044a\u0451\u043c\u0435 \u043f\u043e\u043b\u0443\u0447\u0430\u0435\u0442\u0435 +40% \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f." },
          },
          {
            id: "swan-song",
            tier: 3,
            en: { name: "Swan Song", basic: "Instead of getting downed instantly, you gain the ability to keep on fighting for 3 seconds with a 60% movement penalty before going down.", aced: "Increases the duration of Swan Song by 3 seconds. Ammunition won't be depleted while the effect is active." },
            ru: { name: "\u041b\u0435\u0431\u0435\u0434\u0438\u043d\u0430\u044f \u043f\u0435\u0441\u043d\u044f", basic: "\u0414\u0435\u0440\u0436\u0438\u0442\u0435\u0441\u044c 3 \u0441 \u0441 \u221260% \u043a \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438 \u043f\u0435\u0440\u0435\u0434 \u043f\u0430\u0434\u0435\u043d\u0438\u0435\u043c.", aced: "+3 \u0441 \u0434\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u0438; \u0431\u043e\u0435\u043f\u0440\u0438\u043f\u0430\u0441\u044b \u043d\u0435 \u0440\u0430\u0441\u0445\u043e\u0434\u0443\u044e\u0442\u0441\u044f." },
          },
          {
            id: "feign-death",
            tier: 3,
            en: { name: "Feign Death", basic: "When you get downed, you have a 15% chance to instantly get revived.", aced: "The chance to get instantly revived is increased by an additional 30%." },
            ru: { name: "\u041f\u0440\u0438\u0442\u0432\u043e\u0440\u0438\u0442\u044c\u0441\u044f \u043c\u0451\u0440\u0442\u0432\u044b\u043c", basic: "15% \u0448\u0430\u043d\u0441 \u043c\u0433\u043d\u043e\u0432\u0435\u043d\u043d\u043e \u043f\u043e\u0434\u043d\u044f\u0442\u044c\u0441\u044f \u043f\u0440\u0438 \u043f\u0430\u0434\u0435\u043d\u0438\u0438.", aced: "\u0428\u0430\u043d\u0441 \u043c\u0433\u043d\u043e\u0432\u0435\u043d\u043d\u043e\u0433\u043e \u043f\u043e\u0434\u044a\u0451\u043c\u0430 \u043f\u043e\u0432\u044b\u0448\u0435\u043d \u0435\u0449\u0451 \u043d\u0430 30%." },
          },
          {
            id: "messiah",
            tier: 4,
            en: { name: "Messiah", basic: "While in bleedout, you can revive yourself if you kill an enemy. You only have 1 charge.", aced: "Your Messiah charge is replenished whenever you use a doctor bag." },
            ru: { name: "\u041c\u0435\u0441\u0441\u0438\u044f", basic: "\u0412 \u00ab\u043a\u0440\u043e\u0432\u043e\u0442\u0435\u0447\u0435\u043d\u0438\u0438\u00bb \u0443\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u0432\u0440\u0430\u0433\u0430 \u043f\u043e\u0434\u043d\u0438\u043c\u0430\u0435\u0442 \u0432\u0430\u0441. \u041e\u0434\u0438\u043d \u0437\u0430\u0440\u044f\u0434.", aced: "\u0417\u0430\u0440\u044f\u0434 \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u0430\u0432\u043b\u0438\u0432\u0430\u0435\u0442\u0441\u044f \u043f\u0440\u0438 \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u043d\u0438\u0438 \u0434\u043e\u043a\u0442\u043e\u0440\u0441\u043a\u043e\u0439 \u0441\u0443\u043c\u043a\u0438." },
          },
        ],
      },
      {
        id: "brawler",
        name: { en: "Brawler", ru: "\u0411\u0443\u044f\u043d" },
        skills: [
          {
            id: "martial-arts",
            tier: 1,
            en: { name: "Martial Arts", basic: "You take 50% less damage from all melee attacks. Because of training.", aced: "You are 50% more likely to knock down enemies with a melee strike." },
            ru: { name: "\u0411\u043e\u0435\u0432\u044b\u0435 \u0438\u0441\u043a\u0443\u0441\u0441\u0442\u0432\u0430", basic: "\u221250% \u0443\u0440\u043e\u043d\u0430 \u043e\u0442 \u043b\u044e\u0431\u044b\u0445 \u0430\u0442\u0430\u043a \u0431\u043b\u0438\u0436\u043d\u0435\u0433\u043e \u0431\u043e\u044f.", aced: "\u041d\u0430 50% \u0447\u0430\u0449\u0435 \u0441\u0431\u0438\u0432\u0430\u0435\u0442\u0435 \u0432\u0440\u0430\u0433\u043e\u0432 \u0441 \u043d\u043e\u0433 \u0432 \u0431\u043b\u0438\u0436\u043d\u0435\u043c \u0431\u043e\u044e." },
          },
          {
            id: "bloodthirst",
            tier: 2,
            en: { name: "Bloodthirst", basic: "Every kill you get will increase your next melee attack damage by 100%, up to a maximum of 1600%. This effect gets reset when you kill an enemy with a melee attack.", aced: "Whenever you kill an enemy with a melee attack, you will gain a 50% increase in reload speed for 10 seconds." },
            ru: { name: "\u0416\u0430\u0436\u0434\u0430 \u043a\u0440\u043e\u0432\u0438", basic: "\u041a\u0430\u0436\u0434\u043e\u0435 \u0443\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u0434\u0430\u0451\u0442 +100% \u043a \u0441\u043b\u0435\u0434\u0443\u044e\u0449\u0435\u043c\u0443 \u0443\u0434\u0430\u0440\u0443 (\u0434\u043e 1600%).", aced: "\u0423\u0431\u0438\u0439\u0441\u0442\u0432\u043e \u0432 \u0431\u043b\u0438\u0436\u043d\u0435\u043c \u0431\u043e\u044e \u0434\u0430\u0451\u0442 +50% \u043a \u043f\u0435\u0440\u0435\u0437\u0430\u0440\u044f\u0434\u043a\u0435 \u043d\u0430 10 \u0441." },
          },
          {
            id: "pumping-iron",
            tier: 2,
            en: { name: "Pumping Iron", basic: "Your melee attacks against non-special enemies do 100% more damage.", aced: "Your melee attacks against special enemies do 100% more damage." },
            ru: { name: "\u041a\u0430\u0447\u0430\u044f \u0436\u0435\u043b\u0435\u0437\u043e", basic: "\u0411\u043b\u0438\u0436\u043d\u0438\u0439 \u0431\u043e\u0439 \u043d\u0430\u043d\u043e\u0441\u0438\u0442 +100% \u0443\u0440\u043e\u043d\u0430 \u043e\u0431\u044b\u0447\u043d\u044b\u043c \u0432\u0440\u0430\u0433\u0430\u043c.", aced: "\u0411\u043b\u0438\u0436\u043d\u0438\u0439 \u0431\u043e\u0439 \u043d\u0430\u043d\u043e\u0441\u0438\u0442 +100% \u0443\u0440\u043e\u043d\u0430 \u0441\u043f\u0435\u0446\u043d\u0430\u0437\u043e\u0432\u0446\u0430\u043c." },
          },
          {
            id: "counterstrike",
            tier: 3,
            en: { name: "Counterstrike", basic: "When charging your melee weapon you will counterattack enemies that try to strike you, knocking them down. The knockdown does not deal any damage.", aced: "You gain the ability to counter attack cloakers and their kicks." },
            ru: { name: "\u041a\u043e\u043d\u0442\u0440\u0443\u0434\u0430\u0440", basic: "\u0417\u0430\u0440\u044f\u0436\u0435\u043d\u043d\u044b\u0439 \u0443\u0434\u0430\u0440 \u043a\u043e\u043d\u0442\u0440\u0430\u0442\u0430\u043a\u0443\u0435\u0442 \u0431\u044c\u044e\u0449\u0438\u0445 \u0432\u0430\u0441 \u0432\u0440\u0430\u0433\u043e\u0432 \u0438 \u0441\u0431\u0438\u0432\u0430\u0435\u0442 \u0438\u0445 \u0441 \u043d\u043e\u0433.", aced: "\u041c\u043e\u0436\u043d\u043e \u043a\u043e\u043d\u0442\u0440\u0430\u0442\u0430\u043a\u043e\u0432\u0430\u0442\u044c \u043a\u043b\u043e\u0430\u043a\u0435\u0440\u043e\u0432 \u0438 \u0438\u0445 \u0443\u0434\u0430\u0440\u044b." },
          },
          {
            id: "berserker",
            tier: 3,
            en: { name: "Berserker", basic: "The lower your health, the more damage you do. When your health is below 50%, you will do up to 250% more melee and saw damage.", aced: "The lower your health, the more damage you do. When your health is below 50%, you will do up to 100% more damage with ranged weapons as well." },
            ru: { name: "\u0411\u0435\u0440\u0441\u0435\u0440\u043a\u0435\u0440", basic: "\u041d\u0438\u0436\u0435 50% \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f \u2014 \u0434\u043e +250% \u0443\u0440\u043e\u043d\u0430 \u0432 \u0431\u043b\u0438\u0436\u043d\u0435\u043c \u0431\u043e\u044e \u0438 \u043f\u0438\u043b\u043e\u0439.", aced: "\u041d\u0438\u0436\u0435 50% \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f \u2014 \u0434\u043e +100% \u0443\u0440\u043e\u043d\u0430 \u0441\u0442\u0440\u0435\u043b\u043a\u043e\u0432\u043e\u0433\u043e \u043e\u0440\u0443\u0436\u0438\u044f." },
          },
          {
            id: "frenzy",
            tier: 4,
            en: { name: "Frenzy", basic: "You only get 30% of your maximum health and cannot heal above it but you take 10% less damage and healing received is reduced by 75%.", aced: "Damage taken is now reduced by 25% and healing received is reduced by 0%." },
            ru: { name: "\u0411\u0435\u0437\u0443\u043c\u0438\u0435", basic: "\u041c\u0430\u043a\u0441\u0438\u043c\u0443\u043c \u0437\u0434\u043e\u0440\u043e\u0432\u044c\u044f \u2014 30%; \u221210% \u0443\u0440\u043e\u043d\u0430; \u043b\u0435\u0447\u0435\u043d\u0438\u0435 \u221275%.", aced: "\u041f\u043e\u043b\u0443\u0447\u0430\u0435\u043c\u044b\u0439 \u0443\u0440\u043e\u043d \u221225%; \u0448\u0442\u0440\u0430\u0444 \u043a \u043b\u0435\u0447\u0435\u043d\u0438\u044e \u0443\u0431\u0440\u0430\u043d." },
          },
        ],
      },
    ],
  },
]

export const ALL_SKILLS: SkillDef[] = TREES.flatMap((tree) => tree.subtrees.flatMap((sub) => sub.skills))
export const ALL_SUBTREES = TREES.flatMap((tree) => tree.subtrees.map((sub) => ({ tree, sub })))
export const SKILL_BY_ID = Object.fromEntries(ALL_SKILLS.map((s) => [s.id, s])) as Record<string, SkillDef>
export const SUBTREE_BY_SKILL: Record<string, string> = {}
export const TREE_BY_SKILL: Record<string, string> = {}
for (const tree of TREES) {
  for (const sub of tree.subtrees) {
    for (const skill of sub.skills) {
      SUBTREE_BY_SKILL[skill.id] = sub.id
      TREE_BY_SKILL[skill.id] = tree.id
    }
  }
}
