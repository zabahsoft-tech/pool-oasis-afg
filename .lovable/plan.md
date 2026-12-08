# Better daily attendance: clock-in at start of day, clock-out at end

## What you will get
- **Today board (Staff → HR → Attendance):** one row per staff member for the whole day, from the opening time to closing time, showing:
  - Shift time, **Clock in**, **Clock out**, hours worked, and status (Not arrived yet, Working, Late, Left early, Finished, Absent, On leave, Day off).
  - Summary cards at the top: Present, Still working, Late, Left, Absent, On leave.
- **Quick actions for the manager** on each row: "Record clock in" and "Record clock out" with the current time (or a chosen time and a reason). Every change is saved in the attendance history as a correction.
- **Forgotten clock-out:** staff still clocked in after closing are marked "Missing clock out" so the manager can close the day; nothing is closed automatically.
- **Staff clock button:** clearer "Start day" / "End day" with today's in time and hours so far.
- **My attendance:** adds hours worked and status per day.
- Full EN / Dari / Pashto text and right-to-left layout.

## Not changing
Salary deduction rules, payroll, shifts and leave stay as they are; times are still taken from the server.

## Technical details
- Rework `AttendanceTab.tsx` (day timeline, stat cards, row actions, live refresh every 30s + realtime on `attendance_records`), `ClockButton.tsx`.
- Quick in/out actions reuse the existing audited `correct_attendance` RPC (manager-only); no schema change.
- Status helper in `src/lib/hr/attendanceStatus.ts` with unit tests (late, early leave, missing clock-out, absent, on leave).
- New translation keys in the HR namespace.
