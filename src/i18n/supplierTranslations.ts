const en = {
  purchases: 'Purchases', qty: 'Total qty', total: 'Total bought', paid: 'Paid', due: 'Remaining', actions: 'Actions',
  newPurchase: 'New purchase', pay: 'Pay', history: 'History', product: 'Product', unitCost: 'Unit cost', lineTotal: 'Line total', addItem: 'Add item', remove: 'Remove',
  paidNow: 'Paid now', method: 'Payment method', m_cash: 'Cash', m_card: 'Card', m_bank: 'Bank', m_other: 'Other', date: 'Date', reference: 'Invoice / reference', note: 'Note',
  purchaseTotal: 'Purchase total', remainingAfter: 'Will remain to pay', payAll: 'Pay all', save: 'Save purchase', savePay: 'Record payment', saved: 'Saved',
  owedTo: 'You owe', items: 'Items', payments: 'Payments', noHistory: 'Nothing recorded yet', totalsRow: 'Totals', settled: 'Settled', cashNote: 'Payments are taken from Cash on hand (card/bank from the default bank) and appear in the cash record.',
  noItems: 'Add at least one item.', pickProduct: 'Choose a product for every line.', badQty: 'Quantity must be more than zero.', badCost: 'Enter a unit cost.', duplicateProduct: 'Each product can appear only once.', overpay: 'You cannot pay more than is owed.', badAmount: 'Enter an amount more than zero.',
  supplier_overpay: 'You cannot pay more than is owed.', supplier_no_items: 'Add at least one item.', supplier_invalid: 'Check the amounts and fields.', supplier_not_found: 'Supplier not found.', product_not_found: 'Product not found.', plan_expired_read_only: 'Your plan expired. Records are read-only.', not_authorized: 'You do not have permission.', failed: 'Something went wrong. Try again.',
};
type T = typeof en;
const fa: T = {
  purchases: 'خریدها', qty: 'مجموع تعداد', total: 'مجموع خرید', paid: 'پرداخت شده', due: 'باقی‌مانده', actions: 'عملیات',
  newPurchase: 'خرید جدید', pay: 'پرداخت', history: 'تاریخچه', product: 'محصول', unitCost: 'قیمت فی واحد', lineTotal: 'مجموع ردیف', addItem: 'افزودن قلم', remove: 'حذف',
  paidNow: 'پرداخت فعلی', method: 'روش پرداخت', m_cash: 'نقد', m_card: 'کارت', m_bank: 'بانک', m_other: 'دیگر', date: 'تاریخ', reference: 'فاکتور / مرجع', note: 'یادداشت',
  purchaseTotal: 'مجموع خرید', remainingAfter: 'باقی‌مانده برای پرداخت', payAll: 'پرداخت کامل', save: 'ذخیره خرید', savePay: 'ثبت پرداخت', saved: 'ذخیره شد',
  owedTo: 'بدهی شما', items: 'اقلام', payments: 'پرداخت‌ها', noHistory: 'هنوز چیزی ثبت نشده', totalsRow: 'مجموع', settled: 'تسویه شده', cashNote: 'پرداخت‌ها از پول نقد (کارت/بانک از بانک پیش‌فرض) کم می‌شوند و در ثبت پول نقد دیده می‌شوند.',
  noItems: 'حداقل یک قلم اضافه کنید.', pickProduct: 'برای هر ردیف محصول انتخاب کنید.', badQty: 'تعداد باید بیشتر از صفر باشد.', badCost: 'قیمت فی واحد را وارد کنید.', duplicateProduct: 'هر محصول فقط یک بار.', overpay: 'نمی‌توانید بیشتر از بدهی پرداخت کنید.', badAmount: 'مبلغ بیشتر از صفر وارد کنید.',
  supplier_overpay: 'نمی‌توانید بیشتر از بدهی پرداخت کنید.', supplier_no_items: 'حداقل یک قلم اضافه کنید.', supplier_invalid: 'مبالغ و فیلدها را بررسی کنید.', supplier_not_found: 'تأمین‌کننده پیدا نشد.', product_not_found: 'محصول پیدا نشد.', plan_expired_read_only: 'پلان شما ختم شده است. فقط خواندنی.', not_authorized: 'شما اجازه ندارید.', failed: 'مشکلی پیش آمد. دوباره کوشش کنید.',
};
const ps: T = {
  purchases: 'پېرودنې', qty: 'ټول شمېر', total: 'ټول پېرود', paid: 'ورکړل شوي', due: 'پاتې', actions: 'کړنې',
  newPurchase: 'نوی پېرود', pay: 'ورکړه', history: 'تاریخچه', product: 'محصول', unitCost: 'د یوه بیه', lineTotal: 'د کرښې ټول', addItem: 'توکی زیات کړئ', remove: 'لرې کول',
  paidNow: 'اوس ورکړه', method: 'د ورکړې طریقه', m_cash: 'نغد', m_card: 'کارت', m_bank: 'بانک', m_other: 'نور', date: 'نیټه', reference: 'بل / مرجع', note: 'یادښت',
  purchaseTotal: 'د پېرود ټول', remainingAfter: 'ورکولو ته پاتې', payAll: 'ټول ورکړئ', save: 'پېرود خوندي کړئ', savePay: 'ورکړه ثبت کړئ', saved: 'خوندي شو',
  owedTo: 'ستاسو پور', items: 'توکي', payments: 'ورکړې', noHistory: 'تر اوسه هیڅ نه دی ثبت', totalsRow: 'ټول', settled: 'تصفیه شوی', cashNote: 'ورکړې له نغدو پیسو (کارت/بانک له اصلي بانک) کمیږي او د نغدو په ثبت کې ښکاري.',
  noItems: 'لږ تر لږه یو توکی زیات کړئ.', pickProduct: 'د هرې کرښې لپاره محصول وټاکئ.', badQty: 'شمېر باید له صفر ډېر وي.', badCost: 'د یوه بیه ولیکئ.', duplicateProduct: 'هر محصول یوازې یو ځل.', overpay: 'له پور ډېر نشئ ورکولی.', badAmount: 'له صفر ډېر مقدار ولیکئ.',
  supplier_overpay: 'له پور ډېر نشئ ورکولی.', supplier_no_items: 'لږ تر لږه یو توکی زیات کړئ.', supplier_invalid: 'مقدارونه او ساحې وګورئ.', supplier_not_found: 'عرضه کوونکی ونه موندل شو.', product_not_found: 'محصول ونه موندل شو.', plan_expired_read_only: 'ستاسو پلان پای ته رسیدلی. یوازې لوستل.', not_authorized: 'تاسو اجازه نلرئ.', failed: 'ستونزه پیښه شوه. بیا هڅه وکړئ.',
};
export const supplierTranslations = { en, fa, ps };
