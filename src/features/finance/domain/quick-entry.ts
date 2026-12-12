import { expenseKeywords, incomeKeywords, matchQuickCategories } from './quick-entry-keywords';
import type { Account, TransactionDraft } from './types';
import { philippineDateTime, isValidDate } from './dates';
import { parseMoney } from './money';
import { defaultEntryAccount } from './workflows';

/** Pure, bounded phrase parsing. It never saves records or calls a service. */
export function parseQuickEntry(text: string, accounts: readonly Account[], now = new Date(), context?: string, lastUsed?: string): { draft: TransactionDraft; warnings: string[] } {
  if (!text.trim() || text.length > 250) throw new Error('Enter one short transaction, up to 250 characters.');
  let phrase = text.trim();
  if (/[\n;]|\b(?:usd|dollars|eur|euro)\b|\$/i.test(phrase)) throw new Error('Use one PHP transaction per phrase.');
  let accountId = defaultEntryAccount(accounts, context, lastUsed);
  let destinationAccountId: string | undefined;
  const transfer = /\b(cash[ -]?in|cash[ -]?out|transfer|lipat|move(?!\s+it\b))\b/i.test(phrase) && !/\b(fee|fees|charge|charges)\b/i.test(phrase);
  function findAccount(name: string): Account {
    const normalized = (value: string) => value.trim().toLowerCase().replace(/[\s._-]+/g, '');
    const exact = accounts.filter(account => account.name.trim().toLowerCase() === name.trim().toLowerCase());
    const matches = exact.length ? exact : accounts.filter(account => normalized(account.name) === normalized(name));
    if (matches.length !== 1) throw new Error('Use one exact account name.');
    if (matches[0].archived) throw new Error('That account is archived. Choose an active account.');
    return matches[0];
  }
  if (transfer) {
    const endpoints = phrase.match(/\b(?:from|using)\s+(.+?)\s+to\s+(.+)$/i);
    if (!endpoints) throw new Error(/\bto\b/i.test(phrase) ? 'Which account is the money from? Use: Cash in 500 from Cash to GCash.' : 'Include both accounts: Cash in 500 from Cash to GCash.');
    accountId = findAccount(endpoints[1]).id;
    destinationAccountId = findAccount(endpoints[2]).id;
    if (accountId === destinationAccountId) throw new Error('Choose two different accounts.');
    phrase = phrase.slice(0, endpoints.index).trim();
  } else {
    let accountClause = phrase.match(/\b(?:from|using|sa account|into|to)\s+(.+)$/i);
    const filipinoAccount = phrase.match(/\bsa\s+(.+)$/i);
    if (!accountClause && filipinoAccount && accounts.some(account => account.name.toLowerCase().replace(/[\s._-]+/g, '') === filipinoAccount[1].toLowerCase().replace(/[\s._-]+/g, ''))) accountClause = filipinoAccount;
    if (accountClause) {
      accountId = findAccount(accountClause[1]).id;
      phrase = phrase.slice(0, accountClause.index).trim();
    }
  }
  if (!accounts.some((account) => account.id === accountId && !account.archived)) throw new Error('Choose an active account first.');
  if (/\b(refund|utang|borrow|borrowed|loan|external|service sale|service exchange|load resale)\b/i.test(phrase)) throw new Error('Use the regular form for this money movement.');
  if (/\b(tomorrow|bukas|last|ago|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday|kahapon|today|ngayon|yesterday)\b/i.test(phrase.replace(/\b(today|ngayon|yesterday|kahapon)\b/gi, ''))) throw new Error('Use today, yesterday, ngayon, or kahapon; choose other dates in the regular form.');
  const defaults = philippineDateTime(now);
  const dateWords = [...phrase.matchAll(/\b(today|ngayon|yesterday|kahapon)\b/gi)];
  if (dateWords.length > 1) throw new Error('Use only one transaction date.');
  let transactionDate = defaults.transactionDate;
  if (dateWords[0] && /yesterday|kahapon/i.test(dateWords[0][0])) {
    const previous = new Date(transactionDate + 'T12:00:00Z');
    previous.setUTCDate(previous.getUTCDate() - 1);
    transactionDate = previous.toISOString().slice(0, 10);
    if (!isValidDate(transactionDate)) throw new Error('Date is outside the supported range.');
  }
  phrase = phrase.replace(/\b(today|ngayon|yesterday|kahapon)\b/gi, '').trim();
  phrase = phrase.replace(/\bPHP(?=\d)/gi, 'PHP ').replace(/(\d)(pesos?)\b/gi, '$1 $2');
  phrase = phrase.replace(/\bLRT-?([12])\b/gi, (_, line: string) => 'LRT line ' + (line === '1' ? 'one' : 'two')).replace(/\bMRT-?3\b/gi, 'MRT line three');
  const numbers = [...phrase.matchAll(/[-+]?\d[\d,.]*(?:[a-z]+)?/gi)];
  if (numbers.length !== 1) throw new Error('Include exactly one amount. Record multiple transactions separately.');
  const amountText = numbers[0][0];
  const amountIndex = numbers[0].index!;
  if (amountIndex > 0 && /[a-z0-9.,+-]/i.test(phrase[amountIndex - 1])) throw new Error('Separate the amount from the description and include a whole peso digit, such as 0.50.');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?k?$/i.test(amountText)) throw new Error('Use a positive amount such as 120, 1,500.50, or 1.2k.');
  const amount = parseMoney(amountText.replace(/,/g, '').replace(/k$/i, '')) * (/k$/i.test(amountText) ? 1000 : 1);
  if (!Number.isSafeInteger(amount)) throw new Error('Amount exceeds the supported range.');
  const description = (phrase.slice(0, numbers[0].index) + phrase.slice(numbers[0].index! + amountText.length)).replace(/\b(php|pesos|peso)\b/gi, '').replace(/\u20b1/g, '').replace(/\s+/g, ' ').trim();
  if (transfer) return { draft: { type: 'TRANSFER', accountId, destinationAccountId, category: 'Transfer', amount, transactionDate, transactionTime: defaults.transactionTime, notes: description || undefined }, warnings: [] };
  const gift = /\b(gifts?|presents?|regalo|pangregalo)\b/i.test(description);
  const explicitIncome = /\b(income|received|earned|kita|natanggap|nakatanggap)\b/i.test(description);
  const explicitExpense = /\b(expense|spent|paid|bought|buy|gave|give|gastos|bayad|bumili|binili|ibinigay|nagregalo|pangregalo)\b/i.test(description)
    || gift && /\b(?:gifts?|presents?|regalo)\s+(?:for|to|para)\b/i.test(description);
  if (gift && !explicitIncome && !explicitExpense) throw new Error('Was this a gift you received or bought? Use "Received gift 500" or "Bought gift 500".');
  // A station mentioned as a location should not turn coffee into a transport expense.
  const categoryDescription = description.replace(/\b(?:at|near|inside|outside|in|sa)\s+(?:the\s+)?(?:(?:train|mrt|lrt|pnr)\s+station|bus\s+(?:stop|terminal))\b/gi, '');
  const incomes = matchQuickCategories(categoryDescription, incomeKeywords);
  if (gift && explicitIncome) incomes.push('Gifts');
  const expenses = gift && explicitExpense ? ['Gifts'] : matchQuickCategories(categoryDescription, expenseKeywords);
  if ((explicitIncome || incomes.length) && (explicitExpense || expenses.length)) throw new Error('Income or expense is unclear. Use the regular form or simplify the phrase.');
  const type = explicitIncome || incomes.length ? 'INCOME' : 'EXPENSE';
  const matches = type === 'INCOME' ? incomes : expenses;
  if (matches.length > 1) throw new Error('More than one category matches. Use one transaction description or select a category in the regular form.');
  const category = matches[0] ?? (type === 'INCOME' ? 'Other Income' : 'Other');
  return { draft: { type, accountId, category, amount, transactionDate, transactionTime: defaults.transactionTime, notes: description || undefined },
    warnings: matches.length === 0 ? ['Choose a category before saving.'] : [] };
}
