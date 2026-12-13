export interface PerkCard {
  tier: number
  name: string
  effect: string
  nameRu?: string
  effectRu?: string
}

export interface PerkDef {
  id: string
  name: { en: string; ru: string }
  summary: { en: string; ru: string }
  cards: PerkCard[]
  /** Dodge percentage granted by the deck. Missing means 0. */
  dodge?: number
  dodgeVestsOnly?: boolean
  suitDodge?: number
  /** Max-health multiplier increase (0.2 = +20%). Missing means 0. */
  hpPct?: number
  /** Armor multiplier increase (0.35 = +35%). Missing means 0. */
  armorPct?: number
  vestArmorPct?: number
  hpToArmor?: number
  halveHp?: boolean
  armorToHp?: boolean
}

export const PERKS: PerkDef[] = [
  {
    id: "crew-chief",
    name: { en: "Crew Chief", ru: "Капо" },
    summary: { en: "+20% health and +10% armor; crew bonuses from hostages.", ru: "+20% здоровья и +10% брони, командные бонусы за заложников." },
    cards: [
      { tier: 1, name: "Brute Strength", effect: "You grant 8% damage reduction for players in your group. This bonus is doubled for you when you are under 50% health.", nameRu: "Грубая сила", effectRu: "Ваша команда, включая вас, получает на 8% меньше урона. Если ваше здоровье ниже 50%, вы получаете на 16% меньше урона." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Marathon Man", effect: "You and your crew's stamina is increased by 50%.\nIncreases your shout distance by 25%.\nWhen you are within medium range of an enemy, you receive 6% less damage from enemies.\nNote: Crew perks do not stack.", nameRu: "Марафонец", effectRu: "Выносливость всех членов команды, включая вас, увеличена на 50%.\nДистанция вашего крика увеличена на 25%.\nКогда вы находитесь на средней дистанции к врагу, вы получаете на 6% меньше урона.\nВнимание: перки, действующие на напарников, не складываются." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Wolf Pack", effect: "Your crew will gain 10% more health.\nYou will gain 20% more health.\nNote: Crew perks do not stack.", nameRu: "Волчья стая", effectRu: "Здоровье вашей команды увеличено на 10%.\nВаше здоровье увеличено на 20%.\nВнимание: перки, действующие на напарников, не складываются." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Testudo", effect: "You gain 10% more armor and your crew gains an additional 5% more armor.\nNote: Crew perks do not stack.", nameRu: "Тестудо", effectRu: "Ваша броня становится прочнее на 10%, броня напарников — ещё на 5%.\nВнимание: перки, действующие на напарников, не складываются." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Hostage Situation", effect: "You and your crew will gain 6% max health and 12% stamina for each hostage up to 4 times.\nYou and your crew will gain 8% damage reduction for having one or more hostages.\nNote: Crew perks do not stack.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Ситуация с заложниками", effectRu: "Здоровье всей команды, включая вас, а также выносливость увеличиваются на 6% и 12% за каждого связанного заложника соответственно. Навык складывается вплоть до 4 захваченных заложников.\nЕсли у вас есть заложник, все члены команды получают на 8% меньше урона.\nВнимание: перки, действующие на напарников, не складываются.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.2,
    armorPct: 0.1,
  },
  {
    id: "muscle",
    name: { en: "Muscle", ru: "Силовик" },
    summary: { en: "+100% health and 3% regeneration every 5 s.", ru: "+100% здоровья и регенерация 3% каждые 5 с." },
    cards: [
      { tier: 1, name: "Brute Strength", effect: "You gain 10% more health.", nameRu: "Грубая сила", effectRu: "Здоровье увеличено на 10%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Meat Shield", effect: "You are 15% more likely to be targeted when you are close to your crew members.\nYou gain 10% more health.", nameRu: "Мясной щит", effectRu: "Когда вы находитесь рядом с напарниками, вероятность того, что враги выберут вас целью, повышена на 15%.\nВаше здоровье увеличено на 10%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Giant Strength", effect: "You gain an additional 20% more health.", nameRu: "Сила гиганта", effectRu: "Ваше здоровье увеличено ещё на 20%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Disturbing the Peace", effect: "All unsilenced firearms have a chance to spread panic among your enemies.\nPanic will make enemies go into short bursts of uncontrollable fear.", nameRu: "Нарушитель спокойствия", effectRu: "Всё оружие без глушителя имеет шанс сеять панику среди врагов.\nПаника заставляет противников на короткое время терять контроль от страха." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "800-pound Gorilla", effect: "You gain an additional 60% more health.\nYou regenerate 3% of your life every 5 seconds.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Горилла в 800 фунтов", effectRu: "Ваше здоровье увеличено ещё на 60%.\nВы восстанавливаете 3% здоровья каждые 5 секунд.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 1.0,
  },
  {
    id: "armorer",
    name: { en: "Armorer", ru: "Оружейник" },
    summary: { en: "+35% armor and 2 s health immunity when armor breaks.", ru: "+35% брони и 2 с неуязвимости к здоровью при потере брони." },
    cards: [
      { tier: 1, name: "Type I Armor", effect: "You gain 10% more armor.", nameRu: "Броня: Тип I", effectRu: "Прочность брони увеличена на 10%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Type II Armor", effect: "You gain an additional 10% more armor.", nameRu: "Броня: Тип II", effectRu: "Прочность брони увеличена ещё на 10%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Type III Armor", effect: "You gain an additional 10% more armor.", nameRu: "Броня: Тип III", effectRu: "Прочность брони увеличена ещё на 10%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Reinforced Armor", effect: "Your armor recovery rate is increased by 10%.\nWhen your armor gets depleted, you will be immune to health damage for 2 seconds. This effect cannot occur more often than once every 15 seconds.", nameRu: "Запасная броня", effectRu: "Скорость восстановления брони увеличена на 10%.\nКогда броня полностью истощается, вы на 2 секунды становитесь неуязвимы к урону по здоровью. Эффект срабатывает не чаще одного раза в 15 секунд." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Liquid Armor", effect: "You gain an additional 5% more armor.\nReduces the armor recovery time for you and your crew by 10%.\nNote: Crew perks do not stack.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Текучая броня", effectRu: "Прочность брони увеличена ещё на 5%.\nВремя восстановления брони для вас и вашей команды уменьшено на 10%.\nВнимание: перки, действующие на напарников, не складываются.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    armorPct: 0.35,
  },
  {
    id: "rogue",
    name: { en: "Rogue", ru: "Мошенник" },
    summary: { en: "+45% dodge; 25% chance to pierce enemy armor.", ru: "+45% уклонения; 25% шанс пробить броню врага." },
    cards: [
      { tier: 1, name: "Subtle", effect: "Your chance to dodge is increased by 15%.", nameRu: "Коварный", effectRu: "Шанс увернуться увеличен на 15%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Elusive", effect: "You are 15% less likely to be targeted when you are close to your crew members.", nameRu: "Неуловимый", effectRu: "Вы становитесь на 15% менее приоритетной целью." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Показатель скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Evasive", effect: "Your chance to dodge is increased by an additional 15%.", nameRu: "Уклоняющийся", effectRu: "Шанс увернуться увеличен на 15%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Shadow Warrior", effect: "Your chance to dodge is increased by an additional 15%.", nameRu: "Воин в тени", effectRu: "Шанс увернуться увеличен на 15%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Killer Instinct", effect: "All your weapons have a 25% chance to pierce enemy armor.\nIncreases weapon swapping speed by 80%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Инстинкт убийцы", effectRu: "Любое ваше оружие имеет 25% шанс пробить вражескую броню.\nСкорость смены оружия увеличена на 80%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    dodge: 45,
  },
  {
    id: "crook",
    name: { en: "Crook", ru: "Аферист" },
    summary: { en: "+65% armor and up to +40% dodge in ballistic vests.", ru: "+65% брони и до +40% уклонения в бронежилетах." },
    cards: [
      { tier: 1, name: "Subtle", effect: "Your chance to dodge is increased by 15%.", nameRu: "Хитрец", effectRu: "Шанс увернуться увеличен на 15%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Basic Composure", effect: "Your chance to dodge is increased by 5% for ballistic vests.\nYour armor is increased by 20% for ballistic vests.", nameRu: "Хладнокровие: Специалист", effectRu: "При ношении баллистических бронежилетов шанс увернуться увеличен на 5%.\nПрочность всех баллистических бронежилетов увеличена на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Advanced Composure", effect: "Your chance to dodge is increased by 10% for ballistic vests.\nYour armor is increased by 20% for ballistic vests.", nameRu: "Хладнокровие: Мастер", effectRu: "При ношении баллистических бронежилетов шанс увернуться увеличен на 10%.\nПрочность всех баллистических бронежилетов увеличена на 20%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Expert Composure", effect: "Your chance to dodge is increased by 10% for ballistic vests.\nYour armor is increased by 25% for ballistic vests.", nameRu: "Хладнокровие: Эксперт", effectRu: "При ношении баллистических бронежилетов шанс увернуться увеличен на 10%.\nПрочность всех баллистических бронежилетов увеличена на 25%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Master Recovery", effect: "Your armor recovery rate is increased by 10%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Мастерская броня", effectRu: "Скорость восстановления брони увеличена на 10%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    dodge: 40,
    dodgeVestsOnly: true,
    suitDodge: 15,
    vestArmorPct: 0.65,
  },
  {
    id: "hitman",
    name: { en: "Hitman", ru: "Киллер" },
    summary: { en: "Faster armor recovery and akimbo bonuses.", ru: "Ускоренное восстановление брони и бонусы для аккебо." },
    cards: [
      { tier: 1, name: "Basic Recovery", effect: "Your armor recovery rate is increased by 5%.", nameRu: "Базовая броня", effectRu: "Скорость восстановления брони увеличена на 5%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Ambidexterity", effect: "Dual wielded weapons have a -16 stability penalty.\nYour armor recovery rate is increased by an additional 10%.\nAmmo capacity for your akimbo weapons is increased by 50%.", nameRu: "Амбидекстрия", effectRu: "Парное оружие получает штраф к стабильности -16.\nСкорость восстановления брони увеличена ещё на 10%.\nБоезапас парного оружия увеличен на 50%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Показатель скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Advanced Recovery", effect: "Your armor recovery rate is increased by an additional 10%.", nameRu: "Прогрессивная броня", effectRu: "Скорость восстановления брони увеличена ещё на 10%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Expert Recovery", effect: "Your armor recovery rate is increased by an additional 10%.", nameRu: "Современная броня", effectRu: "Скорость восстановления брони увеличена ещё на 10%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Tooth and Claw", effect: "Your armor recovery rate is increased by an additional 10%.\nYour armor will recover 1.5 seconds after being broken, no matter the situation.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Зубы и когти", effectRu: "Скорость восстановления брони увеличена ещё на 10%.\nПосле полного истощения броня начнёт восстанавливаться через 1,5 секунды независимо от ситуации.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
  },
  {
    id: "burglar",
    name: { en: "Burglar", ru: "Взломщик" },
    summary: { en: "+30% dodge; faster lockpicking, pagers and body bagging.", ru: "+30% уклонения, быстрее взлом, пейджеры и упаковка тел." },
    cards: [
      { tier: 1, name: "Sneaky", effect: "Your chance to dodge is increased by 20%.", nameRu: "Уворотливый", effectRu: "Шанс увернуться увеличен на 20%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Bag of Tricks", effect: "Standing still and crouching decreases your chances to be targeted by 10%. You bag corpses 20% faster.", nameRu: "Козырь в рукаве", effectRu: "Если вы пригнулись и не двигаетесь, то вы на 10% менее приоритетная цель. Скорость упаковки трупов увеличена на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Luck of the Irish", effect: "Your chance to dodge is increased by an additional 5%. Your chance to be targeted while standing still and crouching is decreased by an additional 5%. You pick locks 20% faster.", nameRu: "Ирландская удача", effectRu: "Шанс увернуться увеличен на 5%. Если вы пригнулись и не двигаетесь, то вы еще на 5% менее приоритетная цель. Скорость взлома замков увеличена на 20% (не влияет на скорость взлома сейфов)." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Dutch Courage", effect: "Your chance to dodge is increased by an additional 5%. Your chance to be targeted while standing still and crouching is decreased by an additional 5%. You answer pagers 10% faster.", nameRu: "Датский кураж", effectRu: "Шанс увернуться увеличен на 5%. Если вы пригнулись и не двигаетесь, то вы еще на 5% менее приоритетная цель. Скорость ответа на пейджеры увеличена на 10%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Breath of Fresh Air", effect: "Standing still and crouching increases your armor recovery rate by 20%.\nYou gain 10% crouching movement speed.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Глоток свежего воздуха", effectRu: "Скорость восстановления брони увеличена на 20%, если вы стоите на месте или пригнулись.\nСкорость передвижения в приседе увеличена на 10%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    dodge: 30,
  },
  {
    id: "infiltrator",
    name: { en: "Infiltrator", ru: "Интервент" },
    summary: { en: "Close-range damage reduction and melee lifesteal.", ru: "Снижение урона вблизи и лечение от ударов ближнего боя." },
    cards: [
      { tier: 1, name: "Basic Close Combat", effect: "When you are within medium range of an enemy, you receive 12% less damage from enemies.", nameRu: "Специалист ближнего боя", effectRu: "Когда вы находитесь на средней дистанции к врагу, вы получаете на 12% меньше урона." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Advanced Close Combat", effect: "When you are within medium range of an enemy, you receive an additional 8% less damage from enemies.", nameRu: "Мастер ближнего боя", effectRu: "Когда вы находитесь на средней дистанции к врагу, вы получаете ещё на 8% меньше урона." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Expert Close Combat", effect: "When you are within medium range of an enemy, you receive 8% less damage from enemies.\nWhen your melee damage boost is active, the time limit between successive hits is now 7 seconds.", nameRu: "Эксперт ближнего боя", effectRu: "Когда вы находитесь на средней дистанции к врагу, вы получаете на 8% меньше урона.\nПока активен бонус к урону ближнего боя, лимит времени между последовательными ударами составляет 7 секунд." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "OVERDOG", effect: "When you are surrounded by three enemies or more, you receive 8% less damage from enemies.\nYour second and each consecutive melee hit within 1 second of the last one will deal 10 times its normal damage.\nNote: Missing a melee strike resets the buff. The buff can be activated by hitting team AI and civilians as well. Effect does not restart, nor become active if an enemy is countered using Counterstrike.", nameRu: "OVERDOG", effectRu: "Когда вас окружают трое или более врагов, вы получаете на 8% меньше урона.\nВторой и каждый последующий удар в ближнем бою, нанесённый не позднее чем через 1 секунду после предыдущего, наносит в 10 раз больше обычного урона.\nПримечание: промах сбрасывает бонус. Бонус также активируется попаданиями по ИИ-напарникам и гражданским. Эффект не запускается и не продлевается, если враг был парирован навыком Counterstrike." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Life Drain", effect: "Striking an enemy with your melee weapon regenerates 20% of your health. This cannot occur more than once every 10 seconds.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Похититель жизней", effectRu: "Удар по врагу оружием ближнего боя восстанавливает 20% здоровья. Эффект срабатывает не чаще одного раза в 10 секунд.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
  },
  {
    id: "sociopath",
    name: { en: "Sociopath", ru: "Социопат" },
    summary: { en: "+20% armor, armor and health on kills, panic.", ru: "+20% брони, броня и здоровье за убийства, паника." },
    cards: [
      { tier: 1, name: "OVERDOG", effect: "When you are surrounded by three enemies or more, you receive 12% less damage from enemies.\nYour second and each consecutive melee hit within 1 second of the last one will deal 10 times its normal damage.\nNote: Missing a melee strike resets the buff. The buff can be activated by hitting team AI and civilians as well. Effect does not restart, nor become active if an enemy is countered using Counterstrike.", nameRu: "OVERDOG", effectRu: "Когда вас окружают трое или более врагов, вы получаете на 12% меньше урона.\nВторой и каждый последующий удар в ближнем бою, нанесённый не позднее чем через 1 секунду после предыдущего, наносит в 10 раз больше обычного урона.\nПримечание: промах сбрасывает бонус. Бонус также активируется попаданиями по ИИ-напарникам и гражданским. Эффект не запускается и не продлевается, если враг был парирован навыком Counterstrike." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Tension", effect: "Killing an enemy regenerates 30 armor.\nThis cannot occur more than once every 1 second.\nYou gain an additional 10% more armor.", nameRu: "Tension", effectRu: "Убийство противника восстанавливает 30 единиц брони.\nЭффект срабатывает не чаще одного раза в 1 секунду.\nПрочность брони увеличена ещё на 10%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Clean Hit", effect: "Killing an enemy with a melee weapon regenerates 10% health.\nThis cannot occur more than once every 1 second.\nWhen you are within medium range of an enemy you receive 8% less damage.", nameRu: "Clean Hit", effectRu: "Убийство врага оружием ближнего боя восстанавливает 10% здоровья.\nЭффект срабатывает не чаще одного раза в 1 секунду.\nКогда вы находитесь на средней дистанции к врагу, вы получаете на 8% меньше урона." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Overdose", effect: "Killing an enemy at medium range recovers 30 armor.\nThis cannot occur more than once every 1 second.\nYou gain an additional 10% more armor.", nameRu: "Overdose", effectRu: "Убийство противника на средней дистанции восстанавливает 30 единиц брони.\nЭффект срабатывает не чаще одного раза в 1 секунду.\nПрочность брони увеличена ещё на 10%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Showdown", effect: "Killing an enemy at medium range has a 75% chance to spread panic among your enemies.\nPanic will make enemies go into short bursts of uncontrollable fear.\nThis cannot occur more than once every 1 second.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Showdown", effectRu: "Убийство противника на средней дистанции с вероятностью 75% сеет панику среди врагов.\nПаника заставляет противников на короткое время терять контроль от страха.\nЭффект срабатывает не чаще одного раза в 1 секунду.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    armorPct: 0.2,
  },
  {
    id: "gambler",
    name: { en: "Gambler", ru: "Шулер" },
    summary: { en: "+40% health; ammo pickups heal the crew.", ru: "+40% здоровья; аптечки и патроны лечат команду." },
    cards: [
      { tier: 1, name: "Medical Supplies", effect: "Ammo packs you pick up also yield medical supplies and heal you for 16 to 24 health.\nCannot occur more than once every 3 seconds.\nIf the Gambler's current health is lower than another player's, the heal effect on the Gambler is increased by 20%. Stacks up to three times.", nameRu: "Медицинские припасы", effectRu: "Подобранные боеприпасы также содержат медицинские припасы и восстанавливают от 16 до 24 здоровья.\nЭффект срабатывает не чаще одного раза в 3 секунды.\nЕсли ваше здоровье ниже, чем у другого игрока, эффект лечения на вас усилен на 20%. Складывается до трёх раз." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Ammo Give Out", effect: "When you pick up ammo, you trigger an ammo pickup for 50% of normal pickup to other players in your team.\nCannot occur more than once every 5 seconds.\nYou gain 20% more health.", nameRu: "Раздача боеприпасов", effectRu: "Когда вы подбираете боеприпасы, другие игроки в команде получают 50% от обычного количества.\nЭффект срабатывает не чаще одного раза в 5 секунд.\nВаше здоровье увеличено на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Sharing Is Caring", effect: "When you get healed from picking up ammo packs, your teammates also get healed for 50% of the amount.\nYou gain 20% more health.", nameRu: "Забота о ближнем", effectRu: "Когда вы лечитесь, подбирая боеприпасы, ваши напарники также получают 50% от этого количества здоровья.\nВаше здоровье увеличено на 20%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "More Healing 1", effect: "Increase health gained from ammo packs by additional 8.", nameRu: "Больше здоровья 1", effectRu: "Количество здоровья, получаемого из боеприпасов, оставленных противниками, увеличено на 8." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "More Healing 2", effect: "Increase health gained from ammo packs by additional 8.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Больше здоровья 2", effectRu: "Количество здоровья, получаемого из боеприпасов, оставленных противниками, увеличено ещё на 8.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.4,
  },
  {
    id: "grinder",
    name: { en: "Grinder", ru: "Нападающий" },
    summary: { en: "+40% health and healing from damage dealt.", ru: "+40% здоровья и лечение от нанесённого урона." },
    cards: [
      { tier: 1, name: "Histamine", effect: "Damaging an enemy heals 1 life point every 0.3 seconds for 3 seconds.\nThis effect stacks but cannot occur more than once every 1.5 seconds, and only while wearing the Two-piece Suit or Lightweight Ballistic Vest.", nameRu: "Гистамин", effectRu: "Нанося урон противнику, вы восстанавливаете 1 единицу здоровья каждые 0,3 секунды в течение 3 секунд.\nЭффект складывается, но срабатывает не чаще одного раза в 1,5 секунды и только при надетом костюме-двойке или лёгком баллистическом бронежилете." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Adrenaline", effect: "Damaging an enemy now heals 2 life points every 0.3 seconds for 3 seconds.\nYou gain 20% more health.", nameRu: "Адреналин", effectRu: "Нанося урон противнику, вы восстанавливаете 2 единицы здоровья каждые 0,3 секунды в течение 3 секунд.\nВаше здоровье увеличено на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Endorphins", effect: "Damaging an enemy now heals 3 life points every 0.3 seconds for 3 seconds.\nIncreases your chance to pierce enemy armor by 10%.", nameRu: "Эндорфины", effectRu: "Нанося урон противнику, вы восстанавливаете 3 единицы здоровья каждые 0,3 секунды в течение 3 секунд.\nШанс пробить вражескую броню увеличен на 10%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Dopamine", effect: "Damaging an enemy now heals 4 life points every 0.3 seconds for 3 seconds.\nYou gain 20% more health.", nameRu: "Дофамин", effectRu: "Нанося урон противнику, вы восстанавливаете 4 единицы здоровья каждые 0,3 секунды в течение 3 секунд.\nВаше здоровье увеличено на 20%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Euphoria", effect: "Damaging an enemy now heals 4 life points every 0.3 seconds for 4.2 seconds.\nIncrease your chance to pierce enemy armor by 20%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Эйфория", effectRu: "Нанося урон противнику, вы восстанавливаете 4 единицы здоровья каждые 0,3 секунды в течение 4,2 секунд.\nШанс пробить вражескую броню увеличен на 20%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.4,
  },
  {
    id: "yakuza",
    name: { en: "Yakuza", ru: "Якудза" },
    summary: { en: "Armor recovery and speed bonuses at low health.", ru: "Бонусы к восстановлению брони и скорости при низком здоровье." },
    cards: [
      { tier: 1, name: "Koi Irezumi", effect: "The lower your health, the more armor recovery rate you have. When your health is below 50%, you will gain up to 20% armor recovery rate.\nEntering this state negates third party regeneration effects. Bonuses scale linearly with health.", nameRu: "Татуировка Кои", effectRu: "Чем ниже ваше здоровье, тем быстрее восстанавливается ваша броня. Когда ваше здоровье ниже 50%, ваша броня будет восстанавливаться на 20% быстрее." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Hebi Irezumi", effect: "The lower your health, the more movement speed you gain. When your health is below 50%, you will gain up to 20% movement speed.", nameRu: "Татуировка змеи", effectRu: "Чем ниже ваше здоровье, тем быстрее вы передвигаетесь. Когда ваше здоровье ниже 50%, ваша скорость передвижения будет увеличена на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Tora Irezumi", effect: "The lower your health, the more armor recovery rate you have. When your health is below 50%, you will gain up to an additional 20% armor recovery rate.", nameRu: "Татуировка тигра", effectRu: "Чем ниже ваше здоровье, тем быстрее восстанавливается ваша броня. Когда ваше здоровье ниже 50%, ваша броня будет восстанавливаться еще на 20% быстрее." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Ryu Irezumi", effect: "The lower your health, the more armor recovery rate you have. When your health is below 50%, you will gain up to an additional 20% armor recovery rate.", nameRu: "Татуировка дракона", effectRu: "Чем ниже ваше здоровье, тем быстрее восстанавливается ваша броня. Когда ваше здоровье ниже 50%, ваша броня будет восстанавливаться еще на 20% быстрее." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Oni Irezumi", effect: "All berserker state effects in this perk deck will start at 100% health instead of 50%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Татуировка Они", effectRu: "Теперь все эффекты берсерка в этом наборе перков активируются не на 50% здоровья, а на 100%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
  },
  {
    id: "ex-president",
    name: { en: "Ex-President", ru: "Экс-президент" },
    summary: { en: "+40% health, +15% dodge and stored healing.", ru: "+40% здоровья, +15% уклонения и накопление лечения." },
    cards: [
      { tier: 1, name: "Point Break", effect: "While your armor is up, you will store 4 health for every 1 enemy you or your crew kills.\nWhen your armor has been completely depleted and then starts to regenerate, you will gain health equal to the stored health amount.\nMaximum amount of stored health depends on your equipped armor.", nameRu: "На гребне волны", effectRu: "Пока броня не повреждена, вы накапливаете 4 единицы здоровья за каждого противника, убитого вами или вашей командой.\nКогда броня полностью истощается и начинает восстанавливаться, вы получаете всё накопленное здоровье.\nМаксимальный запас накопленного здоровья зависит от надетой брони." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "The Emerging Force", effect: "Increases the amount of health stored from kills by 4.\nYou gain 10% more health.", nameRu: "Второе дыхание", effectRu: "Количество здоровья, накапливаемого за убийства, увеличено на 4.\nВаше здоровье увеличено на 10%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Life of Ice", effect: "Increases the maximum health that can be stored by 50%.\nYou gain 10% more health.\nYour chance to dodge is increased by 10%.\nNote: It will actually increase dodge by 15%.", nameRu: "Ледяное сердце", effectRu: "Максимальный запас накапливаемого здоровья увеличен на 50%.\nВаше здоровье увеличено на 10%.\nШанс увернуться увеличен на 10%.\nПримечание: фактически шанс увернуться повышается на 15%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Awakening Earth", effect: "Increases the amount of health stored from kills by 4.\nYou gain 20% more health.", nameRu: "Пробуждение земли", effectRu: "Количество здоровья, накапливаемого за убийства, увеличено на 4.\nВаше здоровье увеличено на 20%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "The Perfect Line", effect: "Killing an enemy speeds up your armor recovery time depending on how much armor you have. The more armor the less recovery speed gained per kill.\nArmor recovery speed is reset whenever your armor recovers.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Идеальный предел", effectRu: "Убийство противника ускоряет восстановление брони в зависимости от оставшегося запаса брони. Чем больше брони, тем меньше прирост скорости за убийство.\nНакопленное ускорение сбрасывается при полном восстановлении брони.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.4,
    dodge: 15,
  },
  {
    id: "maniac",
    name: { en: "Maniac", ru: "Маньяк" },
    summary: { en: "Hysteria stacks absorb damage for you and the crew.", ru: "Поглощение урона за счёт стаков истерии для вас и команды." },
    cards: [
      { tier: 1, name: "Excitement", effect: "100% of damage you deal is converted into Hysteria Stacks, up to 240 every 4 seconds. Max amount of stacks is 600.\nHysteria Stacks\nYou gain 1 damage absorption for every 30 stacks of Hysteria. Hysteria Stacks decays 60% + 80 every 8 seconds.", nameRu: "Возбуждение", effectRu: "100% наносимого вами урона преобразуется в «Очки истерии» — до 240 очков каждые 4 секунды. Максимальный запас — 600 очков.\nОчки истерии\nВы получаете 1 единицу поглощения урона за каждые 30 очков истерии. Запас очков истерии уменьшается на 60% + 80 единиц каждые 8 секунд." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Outburst", effect: "Members of your crew also gains the effect of your Hysteria Stacks.\nHysteria Stacks from multiple crew members do not stack and only the stacks that gives the highest damage absorption will have an effect.", nameRu: "Волнение", effectRu: "Другие члены команды также получают бонус от ваших очков истерии.\nОчки истерии разных членов команды не складываются: действуют только очки, дающие наибольшее поглощение урона." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Fervor", effect: "Change the decay of your Hysteria Stacks to 60% + 40 every 8 seconds.", nameRu: "Рвение", effectRu: "Очки истерии уменьшаются медленнее: на 60% + 40 каждые 8 секунд." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Recklessness", effect: "Change the damage absorption of your Hysteria Stacks on you and your crew to 1 damage absorption for every 25 stacks of Hysteria.", nameRu: "Безрассудство", effectRu: "Поглощение урона очками истерии для вас и вашей команды становится равным 1 за каждые 25 очков истерии." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Insanity", effect: "Damage absorption from Hysteria Stacks on you is increased by 100%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Безумие", effectRu: "Поглощение урона от «Очков истерии» для вас увеличено на 100%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
  },
  {
    id: "anarchist",
    name: { en: "Anarchist", ru: "Анархист" },
    summary: { en: "50% health becomes 120% armor; armor regenerates in combat.", ru: "50% здоровья переходит в 120% брони; броня восстанавливается в бою." },
    cards: [
      { tier: 1, name: "Blitzkrieg Bop", effect: "Instead of fully regenerating armor when out of combat, The Anarchist will continuously regenerate armor throughout the entire combat. Heavier armor regenerates more armor, but during longer intervals.\nWhen your armor gets depleted, you will be immune to health damage for 2 seconds. This cannot occur more often than once every 15 seconds.\nNote: Skills and perks that increase the armor recovery rate are disabled when using this perk deck.", nameRu: "Блицкриг-боп", effectRu: "Вместо полного восстановления брони вне боя «Анархист» непрерывно восстанавливает броню во время боя. Чем тяжелее броня, тем больше брони восстанавливается, но с более длинными интервалами.\nКогда броня полностью истощается, вы на 2 секунды становитесь неуязвимы к урону по здоровью. Эффект срабатывает не чаще одного раза в 15 секунд.\nПримечание: навыки и перки, повышающие скорость восстановления брони, при использовании этой колоды отключаются." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Straight Edge", effect: "50% of your health is converted into 100% armor.", nameRu: "Чёткая грань", effectRu: "50% вашего здоровья конвертируются в 100% брони." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Death or Glory", effect: "50% of your health is converted into 110% armor.", nameRu: "Смерть или слава", effectRu: "50% вашего здоровья конвертируются в 110% брони." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Rise Above", effect: "50% of your health is converted into 120% armor.", nameRu: "Воспари", effectRu: "50% вашего здоровья конвертируются в 120% брони." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Lust for Life", effect: "Dealing damage will grant you 10 armor - this can only occur once every 1.5 seconds.\nNote: Despite saying 10, it has always granted 30 armor.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Жажда жизни", effectRu: "Нанося урон, вы получаете 10 единиц брони. Эффект срабатывает не чаще одного раза в 1,5 секунды.\nПримечание: несмотря на текст, перк всегда даёт 30 брони.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    halveHp: true,
    hpToArmor: 1.2,
  },
  {
    id: "biker",
    name: { en: "Biker", ru: "Байкер" },
    summary: { en: "Health and armor on kills; bonuses at low pools.", ru: "Здоровье и броня за убийства; бонусы при низких полосах." },
    cards: [
      { tier: 1, name: "Prospect", effect: "Every time you and your crew performs a kill you will gain 5 health and 5 armor. This cannot occur more than 4 times every 4 seconds.", nameRu: "Перспективный", effectRu: "Каждый раз, когда вы или член вашей команды совершит убийство, вы получите 5 здоровья и 5 брони. Это не может произойти более 4 раз каждые 4 секунды." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Tail Gunner", effect: "Every 10% health missing will increase the amount of armor gained from kills by 1.", nameRu: "Сторонник", effectRu: "Каждые 10% потерянного здоровья, увеличат количество восстанавливаемой брони за убийства на  1." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Road Captain", effect: "Every 10% health missing will reduce the 4 second cooldown to kill regen by 0.1 second.", nameRu: "Дорожный капитан", effectRu: "Каждые 10% потерянного здоровья уменьшают 4-секундную задержку восстановления за убийства на 0,1 секунды." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Sgt-at-Arms", effect: "Every 10% armor missing will increase the amount of health gained from kills by 1.", nameRu: "Старшина", effectRu: "Каждые 10% потерянной брони, увеличат количество восстанавливаемого здоровья за убийства на 1." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Prez", effect: "Every 10% armor missing will reduce the 4 second cooldown to kill regen by 0.1 second.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Президент", effectRu: "Каждые 10% потерянной брони уменьшают 4-секундную задержку восстановления за убийства на 0,1 секунды.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
  },
  {
    id: "kingpin",
    name: { en: "Kingpin", ru: "Вор в законе" },
    summary: { en: "+80% health; the Injector heals and taunts.", ru: "+80% здоровья; инъектор лечит и провоцирует врагов." },
    cards: [
      { tier: 1, name: "Bad Guy Coming Through", effect: "Unlocks and equips the Kingpin Injector.\nChanging to another perk deck will make the Injector unavailable again. The Injector replaces your current throwable, is equipped in your throwable slot and can be switched out if desired.\nWhile in game you can use the throwable key to activate the Injector.\nActivating the Injector will heal you with 75% of all damage taken for 6 seconds.\nYou can still take damage during the effect. The Injector can only be used once every 30 seconds, but killing an enemy reduces its cooldown by 1 second.", nameRu: "Сорвиголова", effectRu: "Разблокирует и экипирует инъектор «Вора в законе».\nСмена колоды сделает инъектор снова недоступным. Инъектор заменяет текущее метательное оружие, экипируется в его слот и при желании может быть заменён.\nВ игре инъектор активируется клавишей метательного оружия.\nАктивация инъектора лечит вас на 75% от всего полученного урона в течение 6 секунд.\nПока действует инъектор, вы всё ещё можете получать урон. Инъектор можно использовать раз в 30 секунд, но каждое убийство сокращает перезарядку на 1 секунду." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Play Rough", effect: "You gain 10% more health.", nameRu: "Играй жестче", effectRu: "Вы получаете на 10% больше здоровья." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Public Enemy No. 1", effect: "You gain 10% more health.\nEnemies nearby will prefer targeting you, whenever possible, while the Injector effect is active.", nameRu: "Нарушитель спокойствия", effectRu: "Здоровье увеличено ещё на 10%. Пока активен инъектор, вы станете приоритетной целью для противников." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Balls vs Bullets", effect: "You gain 20% more health.\nThe amount of health received during the Injector effect is increased by 25% while below 50% health.", nameRu: "Весомый аргумент", effectRu: "Ваше здоровье увеличено ещё на 20%.\nКогда ваше здоровье ниже 50%, во время действия инъектора вы восстанавливаете на 25% больше здоровья." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Right to the Top", effect: "You gain 40% more health.\nFor every 5 points of health gained during the Injector effect while at maximum health, the recharge time of the Injector is reduced by 1 second.\nNote: Actually activates every 50 points of health gained.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Мир у твоих ног", effectRu: "Ваше здоровье увеличено ещё на 40%.\nЗа каждые 5 единиц здоровья, полученных во время действия инъектора при полном здоровье, время перезарядки инъектора сокращается на 1 секунду.\nПримечание: фактически эффект срабатывает за каждые 50 единиц полученного здоровья.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.8,
  },
  {
    id: "sicario",
    name: { en: "Sicario", ru: "Сикарио" },
    summary: { en: "+15% dodge, smoke bomb and armor on dodge.", ru: "+15% уклонения, дымовая шашка и броня после уклонения." },
    cards: [
      { tier: 1, name: "Smoker", effect: "Unlocks and equips the throwable Smoke Bomb.\nChanging to another perk deck will make the Smoke Bomb unavailable again. The Smoke Bomb replaces your current throwable, is equipped in your throwable slot and can be switched out if desired.\nWhile in game you can use the throwable key to deploy the Smoke Bomb.\nWhen deployed, the Smoke Bomb creates a smoke screen that lasts for 10 seconds. While standing inside the smoke screen, you and any of your allies automatically avoid 50% of all bullets. Any enemies that stand in the smoke will see their accuracy reduced by 50%.\nAfter the smoke screen dissipates, the Smoke Bomb is on a cooldown for 60 seconds, but killing enemies will reduce this cooldown by 1 second.", nameRu: "Дымовая завеса", effectRu: "Разблокирует и экипирует дымовую шашку.\nСмена колоды сделает шашку снова недоступной. Шашка заменяет текущее метательное оружие, экипируется в его слот и при желании может быть заменена.\nВ игре шашка активируется клавишей метательного оружия.\nПри использовании шашка создаёт дымовую завесу на 10 секунд. Пока вы или ваши союзники стоите в завесе, вы автоматически уклоняетесь от 50% всех пуль. Точность врагов, находящихся в дыму, снижена на 50%.\nПосле рассеивания дыма шашка уходит на перезарядку на 60 секунд, но каждое убийство сокращает её на 1 секунду." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Twitch", effect: "Every time the player gets shot, 20% dodge chance is gained. This effect is reset once the player dodges and will not occur for the next 4 second.", nameRu: "Момент удачи", effectRu: "Когда игрок получает ранение, прибавка к его шансу увернуться будет увеличена на 20%. Данный эффект сбросится в случае удачного уворота и он получит время восстановления 4 секунды." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Subtle", effect: "Your chance to dodge is increased by 15%.", nameRu: "Неуловимый", effectRu: "Шанс увернуться увеличен на 15%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Agility Shield", effect: "Dodging will replenish your armor.", nameRu: "Броня ловкача", effectRu: "Удачный уворот восстановит вашу броню." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Unseen Shadow", effect: "All of your perk deck effects are increased by 100% while you are standing in the smoke screen. While any of your allies are standing in the smoke screen, they gain 10% dodge chance.\nNote: Despite the wording, Unseen Shadow does not double the effects of Smoker, Helmet Popping, Blending In, Walk-in Closet, and Fast and Furious.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Невидимая тень", effectRu: "Все эффекты вашей колоды усилены на 100%, пока вы стоите в дымовой завесе. Пока кто-либо из ваших союзников стоит в дыму, он получает 10% шанс увернуться.\nПримечание: несмотря на формулировку, «Невидимая тень» не удваивает эффекты «Дымовой завесы», «Стрельбы по шлемам», «Пряток в толпе», «Тяжёлого пехотинца» и «Быстрого и разъярённого».\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    dodge: 15,
  },
  {
    id: "stoic",
    name: { en: "Stoic", ru: "Стоик" },
    summary: { en: "Armor becomes health; 75% of damage is delayed.", ru: "Броня переходит в здоровье; 75% урона откладывается." },
    cards: [
      { tier: 1, name: "Virtue", effect: "Unlocks and equips the Stoic Hip Flask.\nChanging to another perk deck will make the Stoic Hip Flask unavailable again. The Stoic Hip Flask replaces your current throwable, is equipped in your throwable slot and can be switched out if desired.\nDamage taken is now reduced by 75%. The remaining damage will be applied directly.\nThe 75% reduced damage will be applied over-time (12 seconds) instead.\nYou can use the throwable key to activate the Stoic Hip Flask and immediately negate any pending damage. The flask has a 10 second cooldown but time remaining will be lessened by 1 second per enemy killed.", nameRu: "Нравственность", effectRu: "Разблокирует и экипирует флягу «Стоика».\nСмена колоды сделает флягу снова недоступной. Фляга заменяет текущее метательное оружие, экипируется в его слот и при желании может быть заменена.\nПолучаемый урон уменьшен на 75%. Оставшийся урон наносится сразу.\n75% уменьшенного урона вместо этого растягивается во времени на 12 секунд.\nВ игре фляга активируется клавишей метательного оружия и мгновенно снимает весь отложенный урон. Перезарядка фляги — 10 секунд, но каждое убийство сокращает её на 1 секунду." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Un-moved", effect: "All of your armor is converted and applied to your health.", nameRu: "Бесчувственный", effectRu: "Вся ваша броня конвертирована в здоровье." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Calm", effect: "After not taking damage for  4 seconds any damage-over-time you are still waiting to receive will be negated.", nameRu: "Умиротворенный", effectRu: "Если вы не получали урона в течение 4 секунд, весь оставшийся периодический урон будет отменён." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Imperturbable", effect: "When your health is below 35%, the cooldown of your flask will be reduced by 2 seconds for each enemy you kill instead of 1 second.", nameRu: "Невозмутимый", effectRu: "Если ваш показатель здоровья ниже 35%, время восстановления вашей фляги будет уменьшено на 2 секунды за каждого убитого врага вместо 1 секунды." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Enduring", effect: "When damage-over-time is removed you will be healed for an additional 50% of the damage-over-time remaining at that point.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Выносливый", effectRu: "Когда периодический урон отменяется, вы восстанавливаете дополнительно 50% от оставшегося на этот момент периодического урона.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    armorToHp: true,
  },
  {
    id: "tag-team",
    name: { en: "Tag Team", ru: "Убойный тандем" },
    summary: { en: "+40% health; the Gas Dispenser heals you and a partner.", ru: "+40% здоровья; газовый дозатор лечит вас и напарника." },
    cards: [
      { tier: 1, name: "Soul Mates", effect: "Unlocks and equips the Gas Dispenser.\nChanging to another perk deck will make the Gas Dispenser unavailable again. The Gas Dispenser replaces your current throwable, is equipped in your throwable slot and can be switched out if desired.\nTo activate the Gas Dispenser you need to look at another allied unit within an 18 meter radius with clear line of sight and press the throwable key to tag them.\nEach enemy you or the tagged unit kills will now heal you for 15 health and the tagged unit for 7.5 health.\nEach enemy you kill will now extend the duration of the effect by 1.3 seconds and reduce the cooldown timer by 2 seconds.\nThe effect will last for a duration of 12 seconds and has a cooldown of 60 seconds.\nNote: The cooldown begins immediately upon usage, rather than after the effect ends. The cooldown reduction on kill is always active, not only when the Dispenser is in use.", nameRu: "Товарищи по духу", effectRu: "Разблокирует и экипирует газовый распылитель «Парилку».\nСмена колоды сделает распылитель снова недоступным. Распылитель заменяет текущее метательное оружие, экипируется в его слот и при желании может быть заменён.\nЧтобы пометить союзника, посмотрите на него в радиусе 18 метров при прямой видимости и нажмите клавишу метательного оружия.\nКаждый противник, убитый вами или помеченным союзником, восстанавливает вам 15 здоровья, а помеченному союзнику — 7,5 здоровья.\nКаждое ваше убийство продлевает эффект на 1,3 секунды и сокращает перезарядку на 2 секунды.\nЭффект длится 12 секунд, перезарядка — 60 секунд.\nПримечание: перезарядка начинается сразу при использовании, а не после окончания эффекта. Сокращение перезарядки за убийства действует всегда, а не только во время эффекта." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Scent", effect: "Your maximum health is increased by 20%.", nameRu: "Пар", effectRu: "Здоровье увеличено на 20%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Synergy", effect: "Each enemy you or the tagged unit kills will now grant you 2 absorption up to a maximum of 20.\nThis effect will last until the perk deck item goes out of cooldown.", nameRu: "Парный приём", effectRu: "Каждый противник, убитый вами или помеченным союзником, даёт вам 2 единицы поглощения урона, вплоть до 20.\nЭффект действует до окончания перезарядки предмета колоды." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Inhale", effect: "Your maximum health is increased by 20%.", nameRu: "Затяжка", effectRu: "Здоровье увеличено на 20%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Harmony", effect: "Each enemy the tagged unit kills will now reduce your perk deck item cooldown timer by 2 seconds until you are no longer paired.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Гармония", effectRu: "Каждый противник, убитый помеченным союзником, сокращает перезарядку предмета вашей колоды на 2 секунды, пока вы остаётесь в паре.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.4,
  },
  {
    id: "hacker",
    name: { en: "Hacker", ru: "Хакер" },
    summary: { en: "+20% health and +30% dodge; Pocket ECM.", ru: "+20% здоровья и +30% уклонения; карманный РЭБ." },
    cards: [
      { tier: 1, name: "Code Glitch", effect: "Unlocks and equips the Pocket ECM Device.\nChanging to another perk deck will make the Pocket ECM Device unavailable again. The Pocket ECM Device replaces your current throwable, it can be switched out if desired.\nWhile in game you can use the throwable key to activate the Pocket ECM Device.\nActivating the Pocket ECM Device before the alarm is raised will trigger the jamming effect, disabling all electronics and pagers for a 6 second duration.\nActivating the Pocket ECM Device after the alarm is raised will trigger the feedback effect, granting a chance to stun enemies on the map every second for a 6 second duration.\nThe Pocket ECM Device has 2 charges, each with a 100 second cooldown timer. Killing enemies will shorten the cooldown time by 6 seconds.\nNote: Charges run on separate cooldowns. When both charges are used, the second charge will not run its cooldown or have it reduced by kills until the first charge's cooldown finishes.", nameRu: "Глюк в системе", effectRu: "Разблокирует и экипирует карманный генератор помех.\nСмена колоды сделает генератор снова недоступным. Генератор заменяет текущее метательное оружие, экипируется в его слот и при желании может быть заменён.\nВ игре генератор активируется клавишей метательного оружия.\nАктивация до поднятия тревоги запускает глушение: все электронные устройства и пейджеры отключаются на 6 секунд.\nАктивация после поднятия тревоги запускает звуковую петлю: каждую секунду в течение 6 секунд у врагов есть шанс быть оглушёнными.\nУ генератора 2 заряда, каждый с перезарядкой 100 секунд. Каждое убийство сокращает перезарядку на 6 секунд.\nПримечание: заряды перезаряжаются отдельно. Пока идёт перезарядка первого заряда, второй не расходует и не сокращает свою перезарядку." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "OpSec", effect: "Your maximum health is increased by 20%.", nameRu: "OpSec", effectRu: "Здоровье увеличено на 20%" },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Bit Decay", effect: "Killing an enemy while the feedback effect is active will regenerate 20 health. Your chance to dodge is increased by 15%.", nameRu: "Деградация ПО", effectRu: "Убийство врага во время действия звуковой петли восстанавливает 20 здоровья. Шанс увернуться увеличен на 15%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов. Не работает с особыми боеприпасами для дробовиков и DMR наборами для штурмовых винтовок." },
      { tier: 7, name: "Kluge", effect: "Killing at least 1 enemy while the feedback or jamming effect is active will grant 20 dodge for 30 seconds.", nameRu: "Смекалка", effectRu: "Убийство хотя бы 1 противника во время действия звуковой петли или глушения даёт 20 уклонения на 30 секунд." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Botnet", effect: "Crew members killing enemies while the feedback effect is active will regenerate 10 health. Your chance to dodge is increased by an additional 15%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Ботнет", effectRu: "Убийство противников вашими напарниками во время звуковой петли восстанавливает им 10 здоровья. Шанс увернуться увеличен ещё на 15%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.2,
    dodge: 30,
  },
  {
    id: "leech",
    name: { en: "Leech", ru: "Кровопийца" },
    summary: { en: "+80% health; the Ampule splits health into segments.", ru: "+80% здоровья; ампула делит здоровье на сегменты." },
    cards: [
      { tier: 1, name: "Momentum", effect: "Unlocks and equips the Leech Ampule.\nChanging to another perk deck will make the Leech Ampule unavailable again. The Leech Ampule replaces your current throwable, is equipped in your throwable slot and can be switched out if desired.\nWhile in game you can use the throwable key to activate the Leech Ampule.\nActivating the Leech Ampule will restore 40% health and disables your armor for the duration of the Leech Ampule.\nWhile the Leech Ampule is active your health is divided into segments of 20% and damage taken from enemies removes one segment. Taking a hit that deals over 200 damage will remove two segments at once.\nKilling 2 enemies will restore one segment of your health and block damage for 1 second. Anytime you take damage your teammates are healed for 5% of their health.\nThe Leech Ampule lasts 6 seconds with a 40 seconds cooldown.", nameRu: "Инерция", effectRu: "Разблокирует и экипирует Ампулу Кровопийцы. При смене набора перков Ампула станет недоступна. Ампула заменяет ваше метательное оружие и находится в его слоте; её можно сменить при желании.\nВ игре активируется клавишей метательного. Активация восстанавливает 40% здоровья и отключает броню на время действия.\nПока ампула активна, здоровье разделено на сегменты по 20%, а урон врагов снимает один сегмент. Удар сильнее 200 урона снимает два сегмента.\nУбийство 2 врагов восстанавливает сегмент и блокирует урон на 1 с. Получая урон, вы лечите напарников на 5% их здоровья.\nАмпула действует 6 с, перезарядка 40 с." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Indomitable", effect: "Your maximum health is increased by 20%.\nWhile the Leech Ampule is active you cannot go into bleedout, but being out of health will slow you down by 80%.", nameRu: "Непокоримый", effectRu: "Максимальное здоровье увеличено на 20%.\nПока ампула активна, вы не можете уйти в нокдаун, но при нуле здоровья скорость передвижения снижена на 80%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Stalwart", effect: "The Leech Ampule duration is increased to 10 seconds.\nKilling an enemy reduces the cooldown of the Leech Ampule by 1 second(s).\nTaking damage now heals teammates by 10% of their health.", nameRu: "Непоколебимый", effectRu: "Длительность ампулы увеличена до 10 с.\nУбийство врага сокращает перезарядку ампулы на 1 с.\nПолучая урон, вы лечите напарников на 10% их здоровья." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов." },
      { tier: 7, name: "Built Different", effect: "Your maximum health is increased by 20%.", nameRu: "Не как все", effectRu: "Максимальное здоровье увеличено на 20%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Symbiosis", effect: "You can now activate Leech Ampule while downed, temporarily reviving you until the end of the Leech Ampule. If you successfully revive a teammate or use a doctor bag before the Leech Ampule ends, you may stay alive if you are above 0 health.\nWhile the Leech Ampule is active your health is now divided into segments of 10%.\nYour maximum health is increased by 40%.\nNote: The in-game description says 60%, but the actual increase from this card is 40%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Симбиоз", effectRu: "Теперь вы можете активировать Ампулу Кровопийцы после падения, что временно поднимет вас на ноги до истечения эффекта Ампулы. Если вы успешно поднимете союзника или используете медицинскую сумку до окончания эффекта Ампулы и ваше здоровье будет выше 0, вы останетесь в живых.\nПока Ампула Кровопийцы активна, ваше здоровье разбивается на сегменты, равные 10% максимального здоровья.\nВаш запас здоровья увеличен на 40%.\nПримечание: в описании игры указано 60%, но фактический прирост от этой карты — 40%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.8,
  },
  {
    id: "copycat",
    name: { en: "Copycat", ru: "Подражатель" },
    summary: { en: "Copies other decks; flexible wildcard.", ru: "Копирует чужие перки; гибкий универсальный вариант." },
    cards: [
      { tier: 1, name: "Tactical Reload", effect: "Auto-reload your secondary weapon after preforming 10 kills with your primary, and vice versa.\nSwapping weapon within 3 seconds of auto-reload is nearly instant.\nNote: Auto-reload counter has no duration, and will last until activated, after which a new counter will immediately begin. Each weapon has a separate counter, and swapping weapons will not reset them.\nChoose 1 of the following perks:\n•Your maximum health is increased by 20%.\n•You gain 5% more armor.\n•Your chance to dodge is increased by 5%.\n•Your crouched and carry movement speed is increased by 10%.", nameRu: "Тактическая перезарядка", effectRu: "Второстепенное оружие автоматически перезаряжается после 10 убийств из основного, и наоборот.\nСмена оружия в течение 3 секунд после автоперезарядки почти мгновенна.\nСчётчик автоперезарядки бессрочен: он срабатывает при следующей смене оружия, после чего начинается заново. У каждого оружия свой счётчик.\nВыберите один из бонусов: максимальное здоровье +20%; броня +5%; шанс уклонения +5%; скорость передвижения в приседе и с грузом +10%." },
      { tier: 2, name: "Helmet Popping", effect: "Increases your headshot damage by 25%.", nameRu: "Стрельба по шлемам", effectRu: "Урон от попадания в голову увеличен на 25%." },
      { tier: 3, name: "Head Games", effect: "Each headshot you land heals 10 health points.\nThis cannot occur more than once every 2 seconds.\nChoose 1 of the following perks:\n•Your maximum health is increased by 20%.\n•You gain 5% more armor.\n•Your chance to dodge is increased by 5%.\n•Your crouched and carry movement speed is increased by 10%.", nameRu: "Игры разума", effectRu: "Каждое попадание в голову лечит 10 единиц здоровья. Не чаще раза в 2 секунды.\nВыберите один из бонусов: максимальное здоровье +20%; броня +5%; шанс уклонения +5%; скорость передвижения в приседе и с грузом +10%." },
      { tier: 4, name: "Blending In", effect: "You gain +1 increased concealment.\nWhen wearing armor, your movement speed is 15% less affected.\nYou gain 45% more experience when you complete days and jobs.", nameRu: "Прятки в толпе", effectRu: "Параметр скрытности увеличен на +1. Ношение брони влияет на скорость передвижения на 15% меньше. Количество очков опыта при завершении дней и контрактов увеличено на 45%." },
      { tier: 5, name: "Is This Your Bullet?", effect: "Dodged bullets will ricochet back on the enemy that fired them.\nDue to how damage cooldown works, this cannot occur more than once every 0.45 seconds on Overkill and below, and 0.35 seconds on and above Mayhem.\nChoose 1 of the following perks:\n•Your maximum health is increased by 20%.\n•You gain 5% more armor.\n•Your chance to dodge is increased by 5%.\n•Your crouched and carry movement speed is increased by 10%.", nameRu: "Это твоя пуля?", effectRu: "Уклонённые пули рикошетят обратно во врага, который их выпустил.\nИз-за механики урона это срабатывает не чаще раза в 0,45 с на Overkill и ниже и раза в 0,35 с на Mayhem и выше.\nВыберите один из бонусов: максимальное здоровье +20%; броня +5%; шанс уклонения +5%; скорость передвижения в приседе и с грузом +10%." },
      { tier: 6, name: "Walk-in Closet", effect: "Unlocks an armor bag equipment for you to use. The armor bag can be used to change your armor during a heist.\nIncreases your ammo pickup to 135% of the normal rate.", nameRu: "Тяжёлый пехотинец", effectRu: "Открывает сумку с бронёй, содержимое которой можно надеть во время ограбления. Враги оставляют на 135% больше патронов." },
      { tier: 7, name: "Grace Period", effect: "When your health gets below 50% you will be immune to health damage for 2 seconds.\nThis cannot occur more than once every 15 seconds.\nChoose 1 of the following perks:\n•Your maximum health is increased by 20%.\n•You gain 5% more armor.\n•Your chance to dodge is increased by 5%.\n•Your crouched and carry movement speed is increased by 10%.", nameRu: "Льготный период", effectRu: "Когда здоровье опускается ниже 50%, вы получаете иммунитет к урону по здоровью на 2 секунды. Не чаще раза в 15 секунд.\nВыберите один из бонусов: максимальное здоровье +20%; броня +5%; шанс уклонения +5%; скорость передвижения в приседе и с грузом +10%." },
      { tier: 8, name: "Fast and Furious", effect: "You deal 5% more damage. Does not apply to melee damage, throwables, grenade launchers, rocket launchers, bows, or crossbows.\nIncreases your doctor bag interaction speed by 20%.", nameRu: "Быстрый и разъярённый", effectRu: "Вы наносите на 5% больше урона. Не распространяется на оружие ближнего боя, метательное оружие, гранатомёты, ракетницы, луки и арбалеты.\nСкорость взаимодействия с медицинскими сумками увеличена на 20%." },
      { tier: 9, name: "Mimicry", effect: "Choose 1 of the following perks:\n•Your maximum health is increased by 20%.\n•You gain 5% more armor.\n•Your chance to dodge is increased by 5%.\n•Your crouched and carry movement speed is increased by 10%.\nDeck Completion Bonus: Your chance of getting a higher quality item during a Payday is increased by 10%.", nameRu: "Мимикрия", effectRu: "Выберите один из бонусов:\n•Максимальное здоровье +20%.\n•Броня +5%.\n•Шанс уклонения +5%.\n•Скорость передвижения в приседе и с грузом +10%.\nБонус завершения колоды: вероятность получить предмет более высокого качества после завершения контракта увеличена на 10%." },
    ],
    hpPct: 0.2,
  },
]

export interface ArmorDef {
  id: string
  name: { en: string; ru: string }
  armor: number
  dodge: number
  concealment: number
  /** Base movement-speed stat of the armor (wiki: Speed). */
  speed: number
  /** Base steadiness (wiki: Steadiness). */
  steadiness: number
  /** Base stamina pool (wiki: Stamina). */
  stamina: number
  requiresIronManAce?: boolean
}

export const ARMORS: ArmorDef[] = [
  { id: "suit", name: { en: "Two-piece Suit", ru: "Костюм-двойка" }, armor: 20, dodge: 5, concealment: 30, speed: 36.8, steadiness: 11, stamina: 51.3 },
  { id: "lbv", name: { en: "Lightweight Ballistic Vest", ru: "Легкий баллистический бронежилет" }, armor: 50, dodge: -5, concealment: 26, speed: 35.9, steadiness: 11.5, stamina: 50 },
  { id: "ballistic-vest", name: { en: "Ballistic Vest", ru: "Баллистический бронежилет" }, armor: 60, dodge: -10, concealment: 23, speed: 35, steadiness: 12, stamina: 47.5 },
  { id: "hbv", name: { en: "Heavy Ballistic Vest", ru: "Тяжелый баллистический жилет" }, armor: 70, dodge: -15, concealment: 21, speed: 33.3, steadiness: 12.9, stamina: 45 },
  { id: "flak-jacket", name: { en: "Flak Jacket", ru: "Противоосколочный бронежилет" }, armor: 90, dodge: -20, concealment: 18, speed: 26.3, steadiness: 13.8, stamina: 42.5 },
  { id: "ctv", name: { en: "Combined Tactical Vest", ru: "Комбинированный тактический жилет" }, armor: 110, dodge: -25, concealment: 12, speed: 22.8, steadiness: 15.7, stamina: 40 },
  { id: "ictv", name: { en: "Improved Combined Tactical Vest", ru: "Улучшенный КТЖ" }, armor: 170, dodge: -55, concealment: 1, speed: 20.1, steadiness: 22, stamina: 35,
    requiresIronManAce: true },
]

export interface EquipmentDef {
  id: string
  name: { en: string; ru: string }
  image: string
  /** Base amount of deployables brought into the heist. */
  base: number
  countLabel: { en: [string, string]; ru: [string, string, string] }
  /** Charges / uses per deployable, when the item has them. */
  uses?: number
  usesNote?: { en: string; ru: string }
  damage?: number
  description: { en: string; ru: string }
  /** Requires Engineering at least basic to select. */
  requiresEngineeringBasic?: boolean
}

export const EQUIPMENT: EquipmentDef[] = [
  {
    id: "ammo-bag",
    name: { en: "Ammo Bag", ru: "Сумка с патронами" },
    image: "/assets/deployables/ammo_bag.webp",
    base: 1,
    countLabel: { en: ["bag", "bags"], ru: ["сумка", "сумки", "сумок"] },
    uses: 4,
    usesNote: { en: "ammo packs (400%)", ru: "пополнений (400% боезапаса)" },
    description: {
      en: "Deployable ammo bag with 4 uses for one weapon's reserve (400%). It only refills guns, not throwables and not cable ties.",
      ru: "Разворачиваемая сумка с 4 использованиями — 400% боезапаса одного оружия. Пополняет только патроны, не метательное и не стяжки.",
    },
  },
  {
    id: "armor-bag",
    name: { en: "Armor Bag", ru: "Сумка с бронёй" },
    image: "/assets/deployables/armor_kit.webp",
    base: 1,
    countLabel: { en: ["bag", "bags"], ru: ["сумка", "сумки", "сумок"] },
    uses: 1,
    usesNote: { en: "use", ru: "использование" },
    description: {
      en: "You start the heist in the Two-piece Suit, then use the bag once to put on the armor chosen in the lobby. Personal use; it does not repair armor.",
      ru: "Ограбление начинается в костюме-двойке, а сумка один раз позволяет надеть выбранный в лобби бронежилет. Личное использование, броню она не ремонтирует.",
    },
  },
  {
    id: "body-bag",
    name: { en: "Body Bag Case", ru: "Кейс с мешками для трупов" },
    image: "/assets/deployables/bodybags_bag.webp",
    base: 1,
    countLabel: { en: ["case", "cases"], ru: ["контейнер", "контейнера", "контейнеров"] },
    uses: 3,
    usesNote: { en: "body bags", ru: "мешков для тел" },
    description: {
      en: "A case with 3 body bags for hiding corpses so patrols do not find them.",
      ru: "Кейс с 3 мешками для трупов: спрячьте тела, чтобы их не нашли патрули.",
    },
  },
  {
    id: "doctor-bag",
    name: { en: "Doctor Bag", ru: "Медицинская сумка" },
    image: "/assets/deployables/doctor_bag.webp",
    base: 1,
    countLabel: { en: ["bag", "bags"], ru: ["сумка", "сумки", "сумок"] },
    uses: 2,
    usesNote: { en: "uses per bag", ru: "использований на сумку" },
    description: {
      en: "Medical kit with 2 uses. Each use fully heals and resets the down counter, so you can go down again.",
      ru: "Медицинская сумка на 2 использования. Каждое полностью лечит и сбрасывает счётчик падений.",
    },
  },
  {
    id: "ecm",
    name: { en: "ECM Jammer", ru: "Генератор помех" },
    image: "/assets/deployables/ecm_jammer.webp",
    base: 1,
    countLabel: { en: ["jammer", "jammers"], ru: ["глушилка", "глушилки", "глушилок"] },
    description: {
      en: "Disables cameras and blocks phone calls for 20 s (25 s with ECM Overdrive basic, 30 s with ECM Specialist aced). Feedback stuns nearby enemies; aced Overdrive opens keycard doors, aced Specialist delays pagers.",
      ru: "Отключает камеры и блокирует звонки на 20 с (25 с с базовой «Перегрузкой», 30 с с ПРО «Специалистом генератора помех»). «Обратная связь» оглушает врагов; ПРО «Перегрузка» открывает двери по ключ-карте, ПРО «Специалист» задерживает пейджеры.",
    },
  },
  {
    id: "fak",
    name: { en: "First Aid Kit", ru: "Аптечка первой помощи" },
    image: "/assets/deployables/first_aid_kit.webp",
    base: 4,
    countLabel: { en: ["kit", "kits"], ru: ["аптечка", "аптечки", "аптечек"] },
    uses: 1,
    usesNote: { en: "use per kit", ru: "использование на аптечку" },
    description: {
      en: "Four instant first aid kits, one use each. Heals to full but does not reset the down counter.",
      ru: "Четыре аптечки по одному использованию. Мгновенно лечат до полного, но не сбрасывают счётчик падений.",
    },
  },
  {
    id: "ordnance-bag",
    name: { en: "Ordnance Bag", ru: "Сумка с боеприпасами" },
    image: "/assets/deployables/ordnance_bag.webp",
    base: 1,
    countLabel: { en: ["bag", "bags"], ru: ["сумка", "сумки", "сумок"] },
    uses: 4,
    usesNote: { en: "uses", ru: "использований" },
    description: {
      en: "Refills every charge of your equipped throwable, 4 times. Unlike an ammo bag it gives no gun ammo and no cable ties.",
      ru: "Пополняет все заряды надетого метательного оружия, 4 раза. В отличие от сумки с патронами, не даёт патронов и стяжек.",
    },
  },
  {
    id: "sentry",
    name: { en: "Sentry Gun", ru: "Турель" },
    image: "/assets/deployables/sentry_gun.webp",
    base: 1,
    countLabel: { en: ["sentry", "sentries"], ru: ["турель", "турели", "турелей"] },
    uses: 100,
    usesNote: { en: "rounds", ru: "патронов" },
    damage: 30,
    description: {
      en: "Automated turret with 400 HP and 100 rounds that fires only at law enforcers. It can be picked up and redeployed to repair it.",
      ru: "Автотурель с 400 HP и 100 патронами, стреляет только по полиции. Её можно подобрать и переставить, чтобы «починить».",
    },
  },
  {
    id: "sentry-silent",
    name: { en: "Suppressed Sentry Gun", ru: "Приглушенная турель" },
    image: "/assets/deployables/sentry_gun_silent.webp",
    base: 1,
    countLabel: { en: ["sentry", "sentries"], ru: ["турель", "турели", "турелей"] },
    uses: 100,
    usesNote: { en: "rounds", ru: "патронов" },
    damage: 30,
    requiresEngineeringBasic: true,
    description: {
      en: "Suppressed sentry unlocked with Engineering basic: the same 400 HP and 100 rounds, but much less likely to be targeted.",
      ru: "Турель с глушителем, открывается базовой «Инженерией»: те же 400 HP и 100 патронов, но враги целятся в неё гораздо реже.",
    },
  },
  {
    id: "spy-camera",
    name: { en: "Spy Camera", ru: "Шпионская камера" },
    image: "/assets/deployables/spy_camera.webp",
    base: 2,
    countLabel: { en: ["camera", "cameras"], ru: ["камера", "камеры", "камер"] },
    description: {
      en: "Two cameras that mark guards and specials in a 30 m cone; you can view them from up to 60 m. Each camera can only be picked up by its owner.",
      ru: "Две камеры, помечающие охранников и спецназ в конусе 30 м; смотреть можно с 60 м. Забрать камеру может только её владелец.",
    },
  },
  {
    id: "trip-mine",
    name: { en: "Trip Mines and Shaped Charges", ru: "Мины и кумулятивные заряды" },
    image: "/assets/deployables/trip_mine.webp",
    base: 3,
    countLabel: { en: ["mine", "mines"], ru: ["мина", "мины", "мин"] },
    uses: 3,
    usesNote: { en: "shaped charges", ru: "кумулятивных зарядов" },
    damage: 1000,
    description: {
      en: "Three laser-triggered mines: 1000 damage in a 3 m blast. The same item brings 3 shaped charges (6 with More Firepower aced) for safes, doors and armored trucks; sensor mode only highlights whoever crosses the beam.",
      ru: "Три мины с лазерным взрывателем: 1000 урона в радиусе 3 м. В комплекте 3 кумулятивных заряда (6 с ПРО «Больше взрывчатки») для сейфов, дверей и броневиков; режим датчика только подсвечивает нарушителей.",
    },
  },
]

export interface ThrowableDef {
  id: string
  name: { en: string; ru: string }
  image: string
  /** Perk deck that automatically equips and locks this gadget. */
  perk?: string
  kind: "throwable" | "gadget"
  capacity: number
  /** How spent units return: automatic regeneration or manual pickup. */
  recovery?: "regen" | "pickup"
  damage?: number
  cooldown?: number
  splash?: number
  description: { en: string; ru: string }
}

export const THROWABLES: ThrowableDef[] = [
  {
    id: "frag",
    name: { en: "Frag Grenade", ru: "Осколочная граната" },
    image: "/assets/throwables/frag.webp",
    kind: "throwable",
    capacity: 3,
    damage: 1600,
    splash: 5,
    description: {
      en: "1600 damage in a 5 m blast.",
      ru: "1600 урона, радиус взрыва 5 м.",
    },
  },
  {
    id: "concussion",
    name: { en: "Concussion Grenade", ru: "Светошумовая граната" },
    image: "/assets/throwables/concussion.webp",
    kind: "throwable",
    capacity: 6,
    splash: 15,
    description: {
      en: "No damage: stuns and blinds enemies within 15 m.",
      ru: "Урона нет: оглушает и слепит врагов в радиусе 15 м.",
    },
  },
  {
    id: "molotov",
    name: { en: "Molotov Cocktail", ru: "Коктейль Молотова" },
    image: "/assets/throwables/molotov.webp",
    kind: "throwable",
    capacity: 3,
    damage: 30,
    splash: 3.5,
    description: {
      en: "30 impact damage and a 3.5 m blast; the fire patch burns for 15 s, damaging every 0.5 s.",
      ru: "30 урона при попадании, взрыв 3,5 м; огонь горит 15 с и наносит урон каждые 0,5 с.",
    },
  },
  {
    id: "dynamite",
    name: { en: "Dynamite", ru: "Динамит" },
    image: "/assets/throwables/dynamite.webp",
    kind: "throwable",
    capacity: 3,
    damage: 1600,
    splash: 5,
    description: {
      en: "1600 damage in a 5 m blast, stat-identical to the Frag.",
      ru: "1600 урона, радиус 5 м — по статам полный аналог осколочной.",
    },
  },
  {
    id: "hef",
    name: { en: "HEF Grenade", ru: "Осколочная граната «HEF»" },
    image: "/assets/throwables/hef.webp",
    kind: "throwable",
    capacity: 3,
    damage: 1600,
    splash: 5,
    description: {
      en: "The same 1600 damage and 5 m blast as the Frag; only the model differs.",
      ru: "Те же 1600 урона и радиус 5 м, что у осколочной, отличается только модель.",
    },
  },
  {
    id: "incendiary",
    name: { en: "Incendiary Grenade", ru: "Зажигательная граната" },
    image: "/assets/throwables/incendiary.webp",
    kind: "throwable",
    capacity: 6,
    damage: 30,
    splash: 5,
    description: {
      en: "30 damage in a 5 m blast; sets enemies on fire but leaves no fire on the ground.",
      ru: "30 урона, радиус 5 м; поджигает врагов, но не оставляет огня на земле.",
    },
  },
  {
    id: "matryoshka",
    name: { en: "Matryoshka Grenade", ru: "Граната «Матрёшка»" },
    image: "/assets/throwables/matryoshka.webp",
    kind: "throwable",
    capacity: 3,
    damage: 1600,
    splash: 5,
    description: {
      en: "1600 damage in a 5 m blast, otherwise identical to the Frag.",
      ru: "1600 урона, радиус 5 м; в остальном как осколочная.",
    },
  },
  {
    id: "viper",
    name: { en: "Viper Grenade", ru: "Граната «Гадюка»" },
    image: "/assets/throwables/viper.webp",
    kind: "throwable",
    capacity: 2,
    damage: 1000,
    splash: 2,
    description: {
      en: "1000 damage in a 2 m blast, then a poison cloud that lasts 20 s and ticks every 0.3 s.",
      ru: "1000 урона, радиус 2 м, затем ядовитое облако на 20 с с тиком каждые 0,3 с.",
    },
  },
  {
    id: "sticky",
    name: { en: "Adhesive Grenade", ru: "Клейкая граната" },
    image: "/assets/throwables/sticky.webp",
    kind: "throwable",
    capacity: 3,
    damage: 1200,
    splash: 5,
    description: {
      en: "1200 damage in a 5 m blast; sticks to the first surface and blows after 2.5 s (10 s if it hits nothing).",
      ru: "1200 урона, радиус 5 м; липнет к первой поверхности и взрывается через 2,5 с (через 10 с, если ни во что не попала).",
    },
  },
  {
    id: "x1-zapper",
    name: { en: "X1-ZAPper", ru: "X1-ZAPper" },
    image: "/assets/throwables/x1_zapper.webp",
    kind: "throwable",
    capacity: 4,
    damage: 600,
    splash: 10,
    description: {
      en: "600 damage and an electric shock to enemies within 10 m.",
      ru: "600 урона и удар током по врагам в радиусе 10 м.",
    },
  },
  {
    id: "snowball",
    name: { en: "Snowball", ru: "Снежок" },
    image: "/assets/throwables/snowball.webp",
    kind: "throwable",
    capacity: 6,
    recovery: "regen",
    damage: 280,
    cooldown: 2,
    splash: 1,
    description: {
      en: "280 damage in a small 1 m silent blast.",
      ru: "280 урона, тихий взрыв радиусом 1 м.",
    },
  },
  {
    id: "shuriken",
    name: { en: "Shuriken", ru: "Сюрикен" },
    image: "/assets/throwables/shuriken.webp",
    kind: "throwable",
    capacity: 10,
    recovery: "pickup",
    damage: 100,
    description: {
      en: "100 damage plus poison (25 over 6 s), silent; can be picked back up.",
      ru: "100 урона плюс яд (25 за 6 с), бесшумные; можно подбирать.",
    },
  },
  {
    id: "javelin",
    name: { en: "Javelin", ru: "Копье" },
    image: "/assets/throwables/javelin.webp",
    kind: "throwable",
    capacity: 3,
    recovery: "pickup",
    damage: 3250,
    description: {
      en: "3250 damage; the spear sticks into surfaces and can be picked back up.",
      ru: "3250 урона; копьё застревает в поверхностях, его можно подобрать.",
    },
  },
  {
    id: "throwing-knife",
    name: { en: "Throwing Knife", ru: "Метательный нож" },
    image: "/assets/throwables/throwing_knife.webp",
    kind: "throwable",
    capacity: 6,
    recovery: "pickup",
    damage: 1100,
    description: {
      en: "1100 damage, silent; can be picked back up.",
      ru: "1100 урона, бесшумный; можно подбирать.",
    },
  },
  {
    id: "throwing-axe",
    name: { en: "Throwing Axe", ru: "Метательный топор" },
    image: "/assets/throwables/throwing_axe.webp",
    kind: "throwable",
    capacity: 6,
    recovery: "pickup",
    damage: 1100,
    description: {
      en: "1100 damage; same stats as the Throwing Knife.",
      ru: "1100 урона; по статам как метательный нож.",
    },
  },
  {
    id: "ace-of-spades",
    name: { en: "Ace of Spades", ru: "Туз пик" },
    image: "/assets/throwables/ace_of_spades.webp",
    kind: "throwable",
    capacity: 21,
    recovery: "pickup",
    damage: 40,
    description: {
      en: "40 damage per card, 21 cards, no poison.",
      ru: "40 урона за карту, 21 карта, без яда.",
    },
  },
  {
    id: "pocket-ecm",
    name: { en: "Pocket ECM Device", ru: "Карманный генератор помех" },
    image: "/assets/throwables/pocket_ecm.webp",
    perk: "hacker",
    kind: "gadget",
    capacity: 2,
    cooldown: 100,
    description: {
      en: "Hacker gadget: a smaller ECM with 2 charges and infinite uses. Disables pagers and electronics, and can feedback in loud.",
      ru: "Гаджет Хакера: уменьшенный РЭБ с 2 зарядами и бесконечным использованием. Отключает пейджеры и электронику, в шуме даёт обратную связь.",
    },
  },
  {
    id: "hip-flask",
    name: { en: "Stoic's Hip Flask", ru: "Фляга Стоика" },
    image: "/assets/throwables/hip_flask.webp",
    perk: "stoic",
    kind: "gadget",
    capacity: 1,
    cooldown: 10,
    description: {
      en: "Stoic gadget: cancels the pending damage-over-time left by the deck (75% of hits over 12 s); a maxed deck converts 50% of it into health. 10 s cooldown.",
      ru: "Гаджет Стоика: снимает отложенный урон от перка (75% попаданий за 12 с); на прокачанной колоде 50% снятого урона идёт в здоровье. Перезарядка 10 с.",
    },
  },
  {
    id: "leech-ampule",
    name: { en: "Leech Ampule", ru: "Ампула Кровопийцы" },
    image: "/assets/throwables/leech_ampule.webp",
    perk: "leech",
    kind: "gadget",
    capacity: 1,
    cooldown: 40,
    description: {
      en: "Leech gadget: heals 40%, disables armor for 6 s and splits health into 20% chunks that regenerate after 2 kills. You cannot go into bleedout while it lasts.",
      ru: "Гаджет Кровопийцы: лечит на 40%, отключает броню на 6 с и делит здоровье на куски по 20%, которые восстанавливаются за 2 убийства. Пока действует, вы не уходите в состояние «при смерти».",
    },
  },
  {
    id: "injector",
    name: { en: "Injector", ru: "Инъектор" },
    image: "/assets/throwables/injector.webp",
    perk: "kingpin",
    kind: "gadget",
    capacity: 1,
    cooldown: 30,
    description: {
      en: "Kingpin gadget: for 6 s every 4 damage taken restores 3 HP (4 HP below 50% health). Regenerates in 30 s.",
      ru: "Гаджет Вора в законе: 6 с каждые 4 полученного урона восстанавливают 3 HP (4 HP при здоровье ниже 50%). Восстанавливается за 30 с.",
    },
  },
  {
    id: "smoke-bomb",
    name: { en: "Smoke Bomb", ru: "Дымовая шашка" },
    image: "/assets/throwables/smoke_bomb.webp",
    perk: "sicario",
    kind: "gadget",
    capacity: 1,
    cooldown: 60,
    description: {
      en: "Sicario gadget: a smoke cloud where the crew dodges 50% of bullets and enemies lose 50% accuracy. 60 s cooldown, shortened by kills.",
      ru: "Гаджет Сикарио: дымовая завеса, в которой команда уклоняется от 50% пуль, а точность врагов падает на 50%. Перезарядка 60 с, убийства её ускоряют.",
    },
  },
  {
    id: "gas-dispenser",
    name: { en: "Gas Dispenser", ru: "Газовый дозатор" },
    image: "/assets/throwables/gas_dispenser.webp",
    perk: "tag-team",
    kind: "gadget",
    capacity: 1,
    cooldown: 60,
    description: {
      en: "Tag Team gadget: links you with an ally within 18 m for 12 s — kills by either of you heal both. 60 s cooldown.",
      ru: "Гаджет Убойного тандема: на 12 с связывает вас с союзником в радиусе 18 м — убийства любого из вас лечат обоих. Перезарядка 60 с.",
    },
  },
]

export const ARMOR_BY_ID = Object.fromEntries(ARMORS.map((a) => [a.id, a])) as Record<string, ArmorDef>
export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p])) as Record<string, PerkDef>
export const EQUIPMENT_BY_ID = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e])) as Record<string, EquipmentDef>
export const THROWABLE_BY_ID = Object.fromEntries(THROWABLES.map((t) => [t.id, t])) as Record<string, ThrowableDef>

/** Gadget that a perk deck forces into the throwable slot. */
export const PERK_GADGET: Record<string, string> = Object.fromEntries(THROWABLES.filter((t) => t.perk).map((t) => [t.perk as string, t.id]))
