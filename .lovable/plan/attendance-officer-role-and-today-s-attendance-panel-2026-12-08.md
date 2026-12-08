# Attendance officer role and Today's attendance panel

## What you will get
- **New staff role: Attendance officer.** You can choose it when adding or editing staff, the same way you choose Receptionist or Shopkeeper. It gets its own role badge.
- **Attendance panel** (new page, "Attendance desk"), for today only:
  - A list of every staff member with today's shift, clock-in time, clock-out time, hours worked and status (Not in yet, Working, Late, Left early, Finished, Absent, On leave).
  - Big **Clock in** / **Clock out** buttons on each person, plus search by name.
  - Summary cards at the top (Present, Working, Late, Left, Absent, On leave), with live updates.
  - The date is always today. The officer can't pick other days, edit past records, or see payroll, salaries, leave or rules.
- **What an attendance officer can open:** only the Attendance desk and their own profile. No POS, money, customers or reports. Money handling stays blocked, as before.
- Owners and managers can also open the Attendance desk. The full HR page stays theirs only.
- Every clock-in or clock-out the officer records keeps their name and the time from the server in the attendance history.
- Full English, Dari and Pashto text, with right-to-left layout, and it works on phones and tablets for use at the door.

## Technical details
- Migration: add `attendance_officer` to `app_role`. Add the `officer_clock(_user_id, _kind)` RPC (security definer; caller must be an officer/admin of the tenant; target must be tenant staff; work_date = tenant's today; uses server `now()` and the existing late/early calculation, plus an audit row). Revoke from anon. Add a read policy for officers to see today's tenant `attendance_records`, `shift_assignments`, `shift_templates`, approved leave and staff profile names.
- Allow the role in the staff caps/role triggers and in the `admin-users` / staff creation role lists.
- Frontend: add the role to `AuthContext`, `RoleBadges`, `Staff.tsx` role select, `TenantUsersTab`, `JoinRequestsTab`, `useHR` staff list and `ClockButton`. Add the `/app/attendance-desk` route and the `AttendanceDesk.tsx` page, which reuses `attendanceStatus.ts`. Sidebar and route guards restrict officers to this page.
- Tests: officer permission helper, and anonymous calls to `officer_clock` are rejected.
