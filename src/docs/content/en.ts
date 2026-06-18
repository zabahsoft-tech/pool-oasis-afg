import type { LocaleContent } from "../types";

const en: LocaleContent = {
  sections: {
    start: { title: "Getting started", description: "Learn the basics of Pool Oasis." },
    customer: { title: "For customers", description: "Book visits, manage memberships, top-up your wallet." },
    reception: { title: "For receptionists", description: "Check-in, lockers, and cashbox handling." },
    shop: { title: "For shopkeepers", description: "POS sales, stock, suppliers, and expenses." },
    admin: { title: "For tenant admins", description: "Manage your pool: customers, plans, reports, staff." },
    super: { title: "For super admins", description: "Run the platform: tenants, plans, broadcasts." },
    notifications: { title: "Notifications", description: "How events become bell, toast, and Telegram alerts." },
    telegram: { title: "Telegram bot", description: "@pool_zdb_bot — commands and linking." },
    errors: { title: "Errors & offline", description: "What happens when something fails." },
    faq: { title: "FAQ", description: "Common questions." },
  },
  topics: {
    overview: {
      title: "What is Pool Oasis",
      summary: "An all-in-one platform to run swimming pools and aquatic centers.",
      body: [
        { type: "p", text: "Pool Oasis is a multi-tenant SaaS for swimming pools. It covers customer memberships, visit check-in, locker and key management, a POS for the snack bar/shop, cashbox accounting, reservations, expenses, and reporting." },
        { type: "h", text: "Who uses it" },
        { type: "ul", items: ["Pool owners and tenant admins", "Receptionists checking customers in", "Shopkeepers selling products", "Customers booking visits and viewing their memberships", "Platform super admins running the network of pools"] },
      ],
    },
    signin: {
      title: "Sign up & sign in",
      body: [
        { type: "p", text: "You can sign in with email + password or with Google. New pools register through the public Sign-up page; new customers can self-register if your pool enables it." },
        { type: "ol", items: ["Go to the sign-in page.", "Pick Google or enter your email and password.", "Forgot your password? Use the reset link on the sign-in page."] },
        { type: "note", text: "Customer accounts and staff accounts are separate. Staff sign in at /auth and reach /app; customers reach /me." },
      ],
    },
    roles: {
      title: "Roles & permissions",
      body: [
        { type: "ul", items: [
          "super_admin — runs the platform, sees every tenant.",
          "tenant_admin — owner of a pool tenant. Full access inside their tenant.",
          "receptionist — visit check-in, lockers, cashbox.",
          "shopkeeper — POS sales, stock, expenses.",
          "customer — books, views memberships and wallet.",
        ]},
        { type: "p", text: "Roles are stored in the user_roles table and checked server-side. The UI hides actions you cannot perform." },
      ],
    },
    booking: {
      title: "Booking a visit or reservation",
      body: [
        { type: "ol", items: ["Sign in and open My pool.", "Pick a session slot from the schedule.", "Confirm and pay (wallet or pay-at-counter).", "You will receive a confirmation in the bell and optionally on Telegram."] },
      ],
    },
    memberships: {
      title: "Memberships & packages",
      body: [
        { type: "p", text: "Memberships are time-based passes (monthly, seasonal). Packages are bundles of visits." },
        { type: "ul", items: ["See remaining days/visits in My memberships.", "Renew before expiry — you'll get a reminder 7 and 1 day before."] },
      ],
    },
    wallet: {
      title: "Wallet & top-ups",
      body: [
        { type: "p", text: "Each customer has a wallet balance. Top-ups can be cash at the counter or online once enabled by your pool." },
        { type: "ul", items: ["Wallet pays for visits, POS purchases, and reservations.", "Every change appears in your wallet ledger."] },
      ],
    },
    "cust-notif": {
      title: "Notifications & announcements",
      body: [
        { type: "p", text: "Your pool sends two kinds of messages: announcements (pinned in the Announcements page) and notifications (bell icon)." },
        { type: "p", text: "You can mute channels in Settings → Notifications." },
      ],
    },
    checkin: {
      title: "Visit check-in",
      body: [
        { type: "ol", items: ["Open Visits.", "Scan or search the customer.", "Pick the session and assign a locker/key.", "Tap Check-in. The visit is recorded with timestamp and assignments."] },
        { type: "note", text: "If the customer has no valid membership or package, the system asks for a one-off entry fee." },
      ],
    },
    lockers: {
      title: "Lockers & keys",
      body: [
        { type: "p", text: "Lockers and pool keys are tracked individually. Assign at check-in, release at check-out." },
        { type: "ul", items: ["Free / Occupied / Maintenance status per locker.", "Key assignments link to the visit for accountability."] },
      ],
    },
    cashbox: {
      title: "Cashbox sessions",
      body: [
        { type: "ol", items: ["Open a session at the start of your shift with the opening float.", "Sales, refunds, and expenses go into the open session automatically.", "At end of shift, count cash and Close session — variance is computed and saved.", "Variances above the configured threshold notify the tenant admin."] },
      ],
    },
    pos: {
      title: "POS sales & returns",
      body: [
        { type: "ol", items: ["Open POS.", "Scan or pick products into the cart.", "Apply a discount or coupon if needed.", "Choose payment: cash, wallet, or card.", "Print/share receipt."] },
        { type: "p", text: "Returns: open the sale from History → Refund. Stock and cashbox adjust automatically." },
      ],
    },
    stock: {
      title: "Stock & low-stock alerts",
      body: [
        { type: "p", text: "Every sale, return, or manual adjustment writes a row in stock_movements. When on_hand drops below the product's low-stock threshold, a notification is sent to the shopkeeper and tenant admin." },
      ],
    },
    expenses: {
      title: "Suppliers & expenses",
      body: [
        { type: "p", text: "Track suppliers and recurring expense templates. Expenses recorded during an open cashbox session are part of that session's reconciliation." },
      ],
    },
    "tenant-settings": {
      title: "Tenant settings & branding",
      body: [
        { type: "p", text: "Settings → Tenant lets you edit pool name, contact details, currency, locales, and branding (logo, colors). Branding shows on the customer portal and receipts." },
      ],
    },
    customers: {
      title: "Customers, memberships, plans, coupons",
      body: [
        { type: "ul", items: ["Customers page: search, create, edit, archive.", "Memberships: assign plans, view history, renew, cancel.", "Plans & packages: create your offerings.", "Coupons: percentage or fixed, attached to plans."] },
      ],
    },
    plans: {
      title: "Reports & cashbox reconciliation",
      body: [
        { type: "p", text: "Reports gives revenue, visits, top products, and staff performance across any range. Cashbox reconciliation lists every session with expected vs counted." },
      ],
    },
    reports: {
      title: "Reports & insights",
      body: [
        { type: "p", text: "Use Insights for trend charts and Reports for raw exportable tables. Both respect the date range picker at the top." },
      ],
    },
    announcements: {
      title: "Announcements",
      body: [
        { type: "p", text: "Create a pinned message visible to your customers and/or staff. Set an expiry to auto-hide." },
      ],
    },
    "notif-prefs": {
      title: "Notification preferences & Telegram",
      body: [
        { type: "p", text: "Settings → Notifications shows a matrix of event kinds × channels (in-app, Telegram). Toggle off anything you don't want." },
        { type: "p", text: "Link Telegram by generating a 6-digit code and sending /start <code> to @pool_zdb_bot." },
      ],
    },
    support: {
      title: "Support inbox",
      body: [
        { type: "p", text: "Open Support to chat with the platform team. New replies show in the bell and on Telegram if linked." },
      ],
    },
    tenants: {
      title: "Tenant directory",
      body: [
        { type: "p", text: "/admin lists every tenant. Approve pending ones, suspend abusive ones, view-as to debug." },
      ],
    },
    "platform-plans": {
      title: "Plans, coupons, payments",
      body: [
        { type: "p", text: "Manage platform-wide plan tiers, top-up coupons, and pending tenant top-ups from the Payments tab." },
      ],
    },
    health: {
      title: "Platform health",
      body: [
        { type: "p", text: "The Health tab surfaces edge function errors, queue depth, and recent failed migrations." },
      ],
    },
    broadcast: {
      title: "Broadcasts (in-app + Telegram)",
      body: [
        { type: "ol", items: [
          "Open /admin → Broadcast tab.",
          "Write a title and message.",
          "Pick audience (All tenants / Active only / Specific plan).",
          "Pick channels (In-app, Telegram).",
          "Optionally pin as Announcement on each tenant.",
          "Send. Delivery stats appear in the history table.",
        ]},
        { type: "note", text: "Telegram delivery reaches tenant admins who have linked their account and not muted the 'announcement' kind." },
      ],
    },
    impersonation: {
      title: "Impersonation (View as tenant)",
      body: [
        { type: "p", text: "Click the eye icon next to a tenant to switch into their view in read-only mode. Writes are blocked by row-level security." },
      ],
    },
    events: {
      title: "Event kinds",
      body: [
        { type: "ul", items: [
          "low_stock — product crossed its threshold.",
          "membership_expiring — 7-day and 1-day reminders.",
          "shift_variance — cashbox closed with variance over threshold.",
          "sale_completed — high-value sale signal.",
          "cashbox_closed — end-of-shift summary.",
          "support_message — new message from platform support.",
          "announcement — tenant or platform announcement.",
        ]},
      ],
    },
    channels: {
      title: "Channels",
      body: [
        { type: "ul", items: [
          "In-app bell — list with unread badge in the top bar.",
          "Toast — real-time popup when the app is open.",
          "Telegram — message via @pool_zdb_bot to linked admins.",
        ]},
      ],
    },
    preferences: {
      title: "Per-user preferences",
      body: [
        { type: "p", text: "Settings → Notifications has a toggle per event × channel. Disabled rows are honored both by the bell-insert and by the Telegram dispatcher." },
      ],
    },
    "bot-commands": {
      title: "Bot commands",
      body: [
        { type: "ul", items: [
          "/start <code> — link your Telegram to your staff account.",
          "/stop — unlink and stop receiving notifications.",
          "/help — show available commands.",
        ]},
      ],
    },
    "link-account": {
      title: "How to link your account",
      body: [
        { type: "ol", items: [
          "Sign in at /app and open Settings → Notifications.",
          "Click 'Link Telegram' to get a 6-digit code (valid for 10 minutes).",
          "Open @pool_zdb_bot on Telegram and send /start <code>.",
          "Confirmation appears in both the bot and the app.",
        ]},
      ],
    },
    retry: {
      title: "Auto-retry behavior",
      body: [
        { type: "p", text: "Network requests are retried with exponential backoff (up to 3 attempts) before showing an error. Mutations are not retried automatically to avoid duplicates." },
      ],
    },
    offline: {
      title: "Offline banner",
      body: [
        { type: "p", text: "When the browser loses connectivity, a banner appears at the top. The app keeps working with cached data; new writes queue until you reconnect." },
      ],
    },
    "not-found": {
      title: "Not-found pages",
      body: [
        { type: "p", text: "Any unknown URL shows a localized 404 with quick links back to the app, the customer portal, and these docs." },
      ],
    },
    "faq-general": {
      title: "General FAQ",
      body: [
        { type: "h", text: "Why don't I see the Broadcast tab?" },
        { type: "p", text: "Only super admins can see /admin and its tabs. Tenant admins see Announcements instead." },
        { type: "h", text: "Why didn't I get a Telegram message?" },
        { type: "p", text: "Check that your account is linked (Settings → Notifications) and that the event kind isn't muted for the Telegram channel." },
      ],
    },
    "faq-billing": {
      title: "Billing FAQ",
      body: [
        { type: "p", text: "Tenant fees are charged monthly based on your plan tier. Coupons applied at signup or renewal show in your wallet ledger as a credit." },
      ],
    },
  },
};

export default en;
