import { describe, expect, it } from 'bun:test';
import { canUseAttendanceDesk, isOfficerOnly, officerPathAllowed } from '../src/lib/hr/attendanceDesk';
describe('attendance officer access', () => {
  it('officer alone is restricted', () => expect(isOfficerOnly(['attendance_officer'])).toBe(true));
  it('officer who is also receptionist is not restricted', () => expect(isOfficerOnly(['attendance_officer', 'receptionist'])).toBe(false));
  it('officer can only open the desk and profile', () => {
    expect(officerPathAllowed('/app/attendance-desk')).toBe(true);
    expect(officerPathAllowed('/app/profile')).toBe(true);
    expect(officerPathAllowed('/app/pos')).toBe(false);
    expect(officerPathAllowed('/app')).toBe(false);
  });
  it('who can use the desk', () => {
    expect(canUseAttendanceDesk(['attendance_officer'])).toBe(true);
    expect(canUseAttendanceDesk(['tenant_admin'])).toBe(true);
    expect(canUseAttendanceDesk(['receptionist'])).toBe(false);
    expect(canUseAttendanceDesk(['receptionist'], true)).toBe(true);
  });
});

import { createClient } from '@supabase/supabase-js';
const url = process.env.VITE_SUPABASE_URL ?? 'https://grreugmamihpgfmgqkyu.supabase.co';
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_hWhfG0wsrGKsOanYPh_wFA_zJK3L9ks';
describe('attendance desk security', () => {
  const anon = createClient(url, key, { auth: { persistSession: false } });
  it('anonymous callers cannot read today\'s board', async () => { const { error } = await (anon.rpc as any)('attendance_desk_today'); expect(error).not.toBeNull(); });
  it('anonymous callers cannot clock staff', async () => { const { error } = await (anon.rpc as any)('officer_clock', { _user_id: '00000000-0000-0000-0000-000000000000', _kind: 'in' }); expect(error).not.toBeNull(); });
});
