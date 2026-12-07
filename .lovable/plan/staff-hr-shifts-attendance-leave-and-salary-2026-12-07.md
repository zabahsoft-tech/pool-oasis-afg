# Staff HR: shifts, attendance, leave and salary

## What you get
A new **HR** area under Staff with five tabs: Schedule, Attendance, Leave, Payroll, Rules. Fully localized (EN/FA/PS) with RTL support.

### 1. Opening hours (Settings)
The pool currently has no opening-hours setting. Add a weekly opening-hours editor (per weekday: open/closed, open time, close time) in Settings > General. Shift templates are suggested from these hours (e.g. Morning = open to midday, Evening = midday to close, Full day).

### 2. Shifts (admin)
- Admin creates shift templates (name, start/end, break minutes, color) — must fit inside opening hours; warns otherwise.
- Weekly schedule grid: assign staff to shifts per day, copy last week, repeat weekly.
- Staff see their own upcoming shifts.

### 3. Attendance (clock in / out)
- Staff press **Clock in / Clock out** from a header button and their profile; time is taken from the server, not the device.
- Each record is matched to the scheduled shift and auto-marked: on time, late (minutes), early leave, overtime, absent (no clock-in by end of shift), on leave, day off.
- Admin view: daily board (who is in now, late, absent), monthly calendar per staff, manual correction with a required reason (audited).

### 4. Leave requests
- Staff submit leave (type: annual, sick, unpaid, other; dates; reason).
- Admin approves/declines; approved paid leave is not counted as absence; unpaid leave is deducted.
- Leave balance per staff per year (annual days set in Rules).
- In-app + Telegram notifications for request and decision.

### 5. Rules (admin-defined)
- Grace minutes before "late".
- Late penalty: per minute, or fixed amount after N late arrivals.
- Absence deduction: one day's salary (salary / working days in month), or a fixed amount.
- Early leave deduction, optional overtime pay rate.
- Annual / sick paid leave days per year.

### 6. Salary & payroll
- Per staff: monthly base salary, allowances.
- Monthly payroll run: base + allowances + overtime − absence/late/unpaid-leave deductions − manual adjustments = net. Admin reviews, edits adjustments with notes, then finalizes (locked).
- Marking a payslip paid records it as a salary expense (category Salaries) — paid from accounting, not the POS drawer.
- Printable/PDF payslip with tenant branding.

## Permissions
- Only owner/admin (and staff with accounting "manage") can edit shifts, rules, salaries, approve leave and finalize payroll.
- Staff can only see their own shifts, attendance, leave and payslips; salaries of others are hidden.
- Respects plan limits (HR available on paid plans; Free gets attendance only — adjustable) and expiry read-only mode.

## Technical details
- New tables: `tenant_opening_hours`, `shift_templates`, `shift_assignments`, `attendance_records`, `leave_requests`, `leave_balances`, `hr_rules`, `staff_salaries`, `payroll_runs`, `payslips`, `payslip_lines` — all tenant-scoped with GRANTs + RLS using `current_tenant_id()` / `has_tenant_role`.
- RPCs: `clock_in()`, `clock_out()` (server time, prevent double open record), `correct_attendance(_id, _reason, ...)` audited, `review_leave(_id, _approve, _note)`, `compute_payroll(_year,_month)` (preview), `finalize_payroll(_run_id)` with row locks and idempotency, `mark_payslip_paid(_id)` creating an expense.
- Absence marking computed in `compute_payroll` and a daily view (no high-frequency cron).
- Notification triggers reuse existing system_notifications/Telegram dispatch.
- Pages: `src/pages/hr/*`, routes `/app/staff/hr/...`, sidebar link under Staff.
- Tests: late/absence/deduction math, leave balance, payroll totals.
