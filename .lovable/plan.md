# Reports page — charts & visual enhancements

Upgrade `src/pages/Reports.tsx` from text-only lists to a visual dashboard using **recharts** (already used in `Accounting.tsx`). Keep the same data source (single-day query) and add a 7‑day trend lookup so charts have meaningful context.

## Layout

```
Header: title + date picker + range toggle (Day / 7d) + Export
KPI strip: Revenue · Sales · Cash · Card  (with delta vs previous day)
Row 1:
  ├── Revenue trend (last 7 days)         — area chart
  └── Payment mix (cash/card/other)       — donut
Row 2:
  ├── Hourly sales (selected day)         — bar chart
  └── Top products                        — horizontal bar (top 5)
Row 3:
  ├── Shifts list (unchanged)
  └── Sales list (unchanged, collapsible)
```

## Data additions (read-only, client side)
- **7‑day revenue trend**: extend the query to fetch sales for `date - 6d → date+1d`, group by day → `{label, revenue, count}`.
- **Hourly buckets**: from the existing day's `sales`, bucket `created_at` by hour 0–23 → `{hour, revenue}`.
- **Payment mix**: compute `{name: cash|card|other, value}` from existing sales (already partly computed).
- **Top products**: already computed — switch from list to horizontal bar.
- **Previous-day deltas**: fetch yesterday's revenue/sales count for KPI delta arrows.

All in a single `useQuery` (key includes date). No backend changes, no new tables, no migration.

## Component changes
- `src/pages/Reports.tsx` — add charts using `recharts` (`AreaChart`, `BarChart`, `PieChart`/donut, `ResponsiveContainer`). Keep existing CSV export. Use semantic tokens (`hsl(var(--primary))`, `hsl(var(--destructive))`, `hsl(var(--muted-foreground))`) — no hard-coded colors.
- New small helper `Stat` already exists; extend it to optionally show a delta badge (▲/▼ + %).
- i18n: add `reports.trend7d`, `reports.paymentMix`, `reports.hourly`, `reports.vsYesterday` (en, fa, ps).

## Out of scope
- Date-range picker beyond 7d toggle.
- New DB aggregates / RPCs.
- Changing Accounting or Insights pages.
