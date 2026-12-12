type Keyword = readonly [string, RegExp];

// Keep aliases here so Quick Entry and its review flow use the existing categories.
export const expenseKeywords: readonly Keyword[] = [
  ['Meals', /\b(breakfast|lunch|dinner|supper|meals?|food|rice|mami|pares|silog|tapsilog|chicken meal|fast food|karinderya|carinderia|canteen meal|pagkain|almusal|agahan|tanghalian|hapunan|ulam)\b/i],
  ['Snacks', /\b(snacks?|chips|biscuits?|crackers?|cookies?|candy|candies|chocolate|popcorn|merienda|meryenda|street food|fishballs?|kwek[ -]?kwek|turon|banana cue|pandesal)\b/i],
  ['Drinks', /\b(juice|soda|drinks?|soft drinks?|bottled water|water bottle|mineral water|drinking water|water refill|water gallon|gallon refill|milk tea|milktea|smoothie|iced tea|inumin)\b/i],
  ['Caf\u00e9', /\b(coffee|cafe|kape|latte|cappuccino|espresso|americano|mocha|cold brew|frappe|coffee shop)\b|\bcaf\u00e9(?=\s|$)/i],
  ['Groceries', /\b(groceries|grocery|supermarket|palengke|wet market|market groceries)\b/i],
  ['Personal Care', /\b(toothbrush|toothpaste|shampoo|conditioner|deodorant|personal care|bath soap|body wash|soap|skincare|skin care|lotion|haircut|barber|salon|sanitary pads|tissue|toilet paper|toiletries)\b/i],
  ['Cleaning Supplies', /\b(detergent|bleach|dishwashing liquid|dishwashing|dish soap|laundry soap|cleaning supplies|cleaning|cleaner|broom|mop|sponge|trash bags|panlinis|sabong panlaba)\b/i],
  ['Mobile Load', /\b(mobile load|regular load|prepaid load|load|prepaid|airtime|reload|paload|nagpaload|phone credit)\b/i],
  ['Mobile Data', /\b(mobile data load|mobile data|mobile internet|data load|data promo|internet promo|prepaid data|data package)\b/i],
  ['Games', /\b(game credits|games?|gaming|in[ -]game purchase|battle pass|game pass|steam wallet|diamonds|robux)\b/i],
  ['Entertainment', /\b(movies?|cinema|entertainment|sine|concert|karaoke|bowling|arcade|theme park)\b/i],
  ['Tech', /\b(game controller|controller|keyboard|mouse|gadgets?|tech|headphones|earphones|earbuds|headset|monitor|laptop|computer|tablet|ssd|flash drive|hard drive|printer)\b/i],
  ['Accessories', /\b(charger|accessor(?:y|ies)|phone case|screen protector|charging cable|usb cable|cable|power bank|powerbank|adapter)\b/i],
  ['School Supplies', /\b(school supplies|printing|printout|photocopy|photocopying|xerox|notebooks?|pens?|pencil|eraser|paper|highlighter|binder|school project|thesis printing)\b/i],
  ['Personal Items', /\b(laptop bag|handcarry bag|bags?|backpack|personal items|umbrella|tumbler|wallet|handbag)\b/i],
  ['Fees', /\b(government id|id lamination|processing fee|service fee|transaction fee|bank fee|atm fee|fees?|charges?|penalty|registration fee)\b/i],
  ['Transport', /\b(jeepneys?|jeep|dyip|pamasahe|fare|bus|tricycle|trike|traysikel|pedicab|train station|train|mrt|lrt|pnr|rail fare|taxi|grab(?:car)?|angkas|joyride|move it|habal[ -]habal|ferry|toll|parking|transport(?:ation)?|commute|gas|gasolina|fuel|petrol)\b/i],
  ['Shopping', /\b(shopping|clothes|clothing|damit|shirt|pants|jeans|shoes|sandals|slippers|dress)\b/i],
  ['Bills', /\b(electric(?:ity)? bill|water bill|internet bill|phone bill|utility bill|bills?|electricity|internet|rent|kuryente|upa|renta|meralco|maynilad|manila water)\b/i],
  ['Health', /\b(medicines?|doctor|health|gamot|vitamins|pharmacy|check[ -]?up|clinic|hospital|dental|dentist|prescription)\b/i],
  ['Education', /\b(tuition|education|school fees?|enrollment|enrolment|transcript(?: of records?)?|school records?|diploma|school documents?|seminar|online course|training course)\b/i],
  ['Family', /\b(family support|support for parents|family expenses|padala sa pamilya|padala sa magulang)\b/i],
  ['Subscriptions', /\b(subscriptions?|netflix|spotify|disney|youtube premium|icloud|google one|apple music|amazon prime)\b/i],
];
export const incomeKeywords: readonly Keyword[] = [
  ['Savings Interest', /\b(savings interest|bank interest|daily interest|interest credited|credited interest|interest earned|earned interest|received interest|interes sa bangko)\b/i],
  ['Part-time Work', /\b(part[ -]?time(?: work| pay| job)?|sideline)\b/i],
  ['Salary', /\b(salary|salaries|sahod|sweldo|suweldo|sueldo|paycheck|payroll|wages)\b/i],
  ['Allowance', /\b(allowance|baon|pocket money)\b/i],
  ['Freelance', /\b(freelance|freelancing|client payment|project payment)\b/i],
  ['Business', /\b(business income|business|sales revenue|sales income|store sales|benta)\b/i],
];

/** A specific phrase wins over a generic word inside it; separate categories still need review. */
export function matchQuickCategories(description: string, keywords: readonly Keyword[]): string[] {
  const hits = keywords.flatMap(([category, pattern]) => [...description.matchAll(new RegExp(pattern.source, 'gi'))].map(match => ({ category, start: match.index!, end: match.index! + match[0].length })));
  return [...new Set(hits.filter(hit => !hits.some(other => other.category !== hit.category && other.start <= hit.start && other.end >= hit.end && other.end - other.start > hit.end - hit.start)).map(hit => hit.category))];
}
