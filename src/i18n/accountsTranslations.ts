const en = {
  title: 'Money accounts', subtitle: 'Cash on hand, banks and sarrafi accounts, managed by hand.', total: 'Total money', addAccount: 'Add account', name: 'Account name', kind: 'Type', number: 'Account number (optional)', opening: 'Opening balance', balance: 'Balance',
  k_cash: 'Cash on hand', k_bank: 'Bank', k_sarrafi: 'Sarrafi', k_other: 'Other',
  transfer: 'Move money', from: 'From account', to: 'To account', amount: 'Amount', fee: 'Fee (optional)', date: 'Date', note: 'Note', reason: 'Reason (required)',
  adjust: 'Adjust balance', deposit: 'Add money', withdraw: 'Take out money', history: 'History', allAccounts: 'All accounts', reverse: 'Reverse', reversed: 'Reversed', reverseConfirm: 'This adds an opposite entry. The original stays in history.',
  archive: 'Archive', unarchive: 'Restore', archived: 'Archived', save: 'Save', empty: 'No movements yet.', viewOnly: 'You can view accounts. Only managers can change them.',
  m_opening: 'Opening balance', m_transfer_in: 'Transfer in', m_transfer_out: 'Transfer out', m_fee: 'Transfer fee', m_adjustment: 'Adjustment', m_payout: 'Partner cash-out', m_payout_reversal: 'Cash-out reversed', m_reversal: 'Reversal',
  saved: 'Saved', failed: 'Something went wrong. Try again.', money_invalid: 'Check the amounts and fields.', money_insufficient: 'Not enough money in this account.', money_account_not_found: 'Account not found.', money_account_archived: 'This account is archived.', money_archive_nonzero: 'Move the balance out before archiving.', money_reason_required: 'Write a reason (at least 3 letters).', money_cannot_reverse: 'This entry cannot be reversed.', plan_expired_read_only: 'Your plan expired. Accounts are read-only.', not_authorized: 'You do not have permission.',
  howTitle: 'How money and dividends work',
  how1: 'Every sale, entrance fee, membership and locker payment is income. Every expense and paid salary is a cost.',
  how2: 'When a month ends, open Partners and review that month. You see all income and costs, then the profit.',
  how3: 'Declare the month once. After that it is locked and nobody can change it. Months go in order, and a loss carries to the next month.',
  how4: 'Each partner gets their share. Pay them with “Record cash-out” and choose which account the money leaves from.',
  how5: 'Money accounts (cash on hand, banks, sarrafi) are kept by hand. Use “Move money” for deposits or sarrafi transfers, and “Adjust balance” to record money in or out with a reason.',
  how6: 'Nothing is deleted. Mistakes are fixed with a reversal that stays in history.',
};
type T = typeof en;
const fa: T = {
  title: 'حساب‌های پولی', subtitle: 'پول نقد، بانک‌ها و صرافی‌ها، به صورت دستی مدیریت می‌شوند.', total: 'مجموع پول', addAccount: 'افزودن حساب', name: 'نام حساب', kind: 'نوع', number: 'شماره حساب (اختیاری)', opening: 'موجودی آغاز', balance: 'موجودی',
  k_cash: 'پول نقد', k_bank: 'بانک', k_sarrafi: 'صرافی', k_other: 'دیگر',
  transfer: 'انتقال پول', from: 'از حساب', to: 'به حساب', amount: 'مبلغ', fee: 'کارمزد (اختیاری)', date: 'تاریخ', note: 'یادداشت', reason: 'دلیل (الزامی)',
  adjust: 'اصلاح موجودی', deposit: 'افزودن پول', withdraw: 'برداشت پول', history: 'تاریخچه', allAccounts: 'همه حساب‌ها', reverse: 'برگشت', reversed: 'برگشت خورده', reverseConfirm: 'یک ثبت مخالف اضافه می‌شود. ثبت اصلی در تاریخچه می‌ماند.',
  archive: 'بایگانی', unarchive: 'بازگردانی', archived: 'بایگانی شده', save: 'ذخیره', empty: 'هنوز هیچ تراکنشی نیست.', viewOnly: 'شما فقط می‌توانید حساب‌ها را ببینید. تنها مدیران می‌توانند تغییر دهند.',
  m_opening: 'موجودی آغاز', m_transfer_in: 'انتقال ورودی', m_transfer_out: 'انتقال خروجی', m_fee: 'کارمزد انتقال', m_adjustment: 'اصلاح', m_payout: 'برداشت شریک', m_payout_reversal: 'برگشت برداشت', m_reversal: 'برگشت',
  saved: 'ذخیره شد', failed: 'مشکلی پیش آمد. دوباره کوشش کنید.', money_invalid: 'مبالغ و فیلدها را بررسی کنید.', money_insufficient: 'پول کافی در این حساب نیست.', money_account_not_found: 'حساب پیدا نشد.', money_account_archived: 'این حساب بایگانی شده است.', money_archive_nonzero: 'پیش از بایگانی، موجودی را انتقال دهید.', money_reason_required: 'یک دلیل بنویسید (حداقل ۳ حرف).', money_cannot_reverse: 'این ثبت قابل برگشت نیست.', plan_expired_read_only: 'پلان شما ختم شده است. حساب‌ها فقط خواندنی‌اند.', not_authorized: 'شما اجازه ندارید.',
  howTitle: 'پول و سود چگونه مدیریت می‌شود',
  how1: 'هر فروش، فیس ورود، عضویت و کرایه لاکر درآمد است. هر مصرف و معاش پرداخت شده هزینه است.',
  how2: 'وقتی ماه تمام شد، بخش شرکا را باز کنید و آن ماه را بررسی کنید. همه درآمدها، هزینه‌ها و سود را می‌بینید.',
  how3: 'هر ماه فقط یک بار اعلان می‌شود. پس از آن قفل است و کسی نمی‌تواند تغییر دهد. ماه‌ها به ترتیب‌اند و زیان به ماه بعد منتقل می‌شود.',
  how4: 'هر شریک سهم خود را می‌گیرد. با «ثبت برداشت» پرداخت کنید و حسابی را که پول از آن خارج می‌شود انتخاب کنید.',
  how5: 'حساب‌های پولی (نقد، بانک، صرافی) دستی نگهداری می‌شوند. برای واریز یا حواله صرافی از «انتقال پول» و برای ورود یا خروج پول با دلیل از «اصلاح موجودی» استفاده کنید.',
  how6: 'هیچ چیزی حذف نمی‌شود. اشتباه‌ها با یک برگشت اصلاح می‌شوند که در تاریخچه می‌ماند.',
};
const ps: T = {
  title: 'د پیسو حسابونه', subtitle: 'نغدې پیسې، بانکونه او صرافي، په لاس سره اداره کیږي.', total: 'ټولې پیسې', addAccount: 'حساب زیات کړئ', name: 'د حساب نوم', kind: 'ډول', number: 'د حساب شمیره (اختیاري)', opening: 'لومړنی بیلانس', balance: 'بیلانس',
  k_cash: 'نغدې پیسې', k_bank: 'بانک', k_sarrafi: 'صرافي', k_other: 'نور',
  transfer: 'پیسې انتقال کړئ', from: 'له حساب څخه', to: 'حساب ته', amount: 'مقدار', fee: 'فیس (اختیاري)', date: 'نیټه', note: 'یادښت', reason: 'دلیل (اړین)',
  adjust: 'بیلانس سم کړئ', deposit: 'پیسې زیاتې کړئ', withdraw: 'پیسې وباسئ', history: 'تاریخچه', allAccounts: 'ټول حسابونه', reverse: 'بیرته', reversed: 'بیرته شوی', reverseConfirm: 'یو مخالف ثبت زیاتیږي. اصلي ثبت په تاریخچه کې پاتې کیږي.',
  archive: 'آرشیف', unarchive: 'بیرته راوړل', archived: 'آرشیف شوی', save: 'خوندي کړئ', empty: 'تر اوسه کومه راکړه ورکړه نشته.', viewOnly: 'تاسو یوازې حسابونه لیدلی شئ. یوازې مدیران یې بدلولی شي.',
  m_opening: 'لومړنی بیلانس', m_transfer_in: 'راتلونکی انتقال', m_transfer_out: 'وتلی انتقال', m_fee: 'د انتقال فیس', m_adjustment: 'سمون', m_payout: 'د شریک برداشت', m_payout_reversal: 'برداشت بیرته شو', m_reversal: 'بیرته',
  saved: 'خوندي شو', failed: 'ستونزه پیښه شوه. بیا هڅه وکړئ.', money_invalid: 'مقدارونه او ساحې وګورئ.', money_insufficient: 'په دې حساب کې کافي پیسې نشته.', money_account_not_found: 'حساب ونه موندل شو.', money_account_archived: 'دا حساب آرشیف شوی.', money_archive_nonzero: 'د آرشیف مخکې بیلانس انتقال کړئ.', money_reason_required: 'یو دلیل ولیکئ (لږ تر لږه ۳ توري).', money_cannot_reverse: 'دا ثبت بیرته نشي کیدی.', plan_expired_read_only: 'ستاسو پلان پای ته رسیدلی. حسابونه یوازې د لوستلو دي.', not_authorized: 'تاسو اجازه نلرئ.',
  howTitle: 'پیسې او ګټه څنګه اداره کیږي',
  how1: 'هر پلور، د ننوتلو فیس، غړیتوب او د لاکر کرایه عاید دی. هر لګښت او ورکړل شوی معاش مصرف دی.',
  how2: 'کله چې میاشت پای ته ورسیږي، شریکان پرانیزئ او هغه میاشت وګورئ. ټول عاید، لګښتونه او ګټه وینئ.',
  how3: 'هره میاشت یوازې یو ځل اعلانیږي. وروسته قفل کیږي او څوک یې نشي بدلولی. میاشتې په ترتیب دي او زیان راتلونکې میاشتې ته ځي.',
  how4: 'هر شریک خپله برخه اخلي. د «برداشت ثبت» سره یې ورکړئ او هغه حساب وټاکئ چې پیسې ترې وځي.',
  how5: 'د پیسو حسابونه (نغدې، بانک، صرافي) په لاس ساتل کیږي. د زیرمې یا صرافي حوالې لپاره «پیسې انتقال کړئ» او د دلیل سره د پیسو د راتګ یا وتلو لپاره «بیلانس سم کړئ» وکاروئ.',
  how6: 'هیڅ شی نه ړنګیږي. تیروتنې د بیرته کولو سره سمیږي چې په تاریخچه کې پاتې کیږي.',
};
const pEn = { month: 'Month', selectMonth: 'Month to declare', noMonths: 'All finished months are declared. The next month opens when the current month ends.', monthLocked: 'Declared and locked', legacy: 'Custom period (older)', income: 'Income', costs: 'Costs', discounts: 'Discounts given', byMethod: 'Paid by method', payFrom: 'Pay from account', partner_month_not_ended: 'This month has not ended yet.', partner_month_declared: 'This month is already declared.', partner_month_locked: 'Declared months are locked.', money_insufficient: 'Not enough money in the chosen account.', money_account_archived: 'This account is archived.', howOpen: 'How it works' };
const pFa: typeof pEn = { month: 'ماه', selectMonth: 'ماه برای اعلان', noMonths: 'همه ماه‌های تمام شده اعلان شده‌اند. ماه بعدی پس از پایان ماه جاری باز می‌شود.', monthLocked: 'اعلان شده و قفل', legacy: 'دوره سفارشی (قدیمی)', income: 'درآمد', costs: 'هزینه‌ها', discounts: 'تخفیف‌های داده شده', byMethod: 'پرداخت بر اساس روش', payFrom: 'پرداخت از حساب', partner_month_not_ended: 'این ماه هنوز تمام نشده است.', partner_month_declared: 'این ماه قبلاً اعلان شده است.', partner_month_locked: 'ماه‌های اعلان شده قفل‌اند.', money_insufficient: 'پول کافی در حساب انتخاب شده نیست.', money_account_archived: 'این حساب بایگانی شده است.', howOpen: 'چگونه کار می‌کند' };
const pPs: typeof pEn = { month: 'میاشت', selectMonth: 'د اعلان میاشت', noMonths: 'ټولې پای ته رسیدلې میاشتې اعلان شوې. بله میاشت د اوسنۍ میاشتې له پای وروسته پرانیستل کیږي.', monthLocked: 'اعلان شوې او قفل', legacy: 'ځانګړې موده (زړه)', income: 'عاید', costs: 'لګښتونه', discounts: 'ورکړل شوي تخفیفونه', byMethod: 'د طریقې له مخې ورکړه', payFrom: 'له حساب څخه ورکړه', partner_month_not_ended: 'دا میاشت لا پای ته نه ده رسیدلې.', partner_month_declared: 'دا میاشت دمخه اعلان شوې.', partner_month_locked: 'اعلان شوې میاشتې قفل دي.', money_insufficient: 'په ټاکل شوي حساب کې کافي پیسې نشته.', money_account_archived: 'دا حساب آرشیف شوی.', howOpen: 'څنګه کار کوي' };
export const accountsTranslations = { en, fa, ps };
export const partnerExtraTranslations = { en: pEn, fa: pFa, ps: pPs };
