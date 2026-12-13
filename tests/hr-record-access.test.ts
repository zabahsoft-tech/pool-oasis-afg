import { expect, test } from 'bun:test';
import { canEditHRRecord } from '../src/lib/hr/recordAccess';

test('pool admins cannot edit their own attendance or salary records', () => {
  expect(canEditHRRecord('owner', 'owner', true, false)).toBe(false);
});
test('authorized managers can edit another staff member', () => {
  expect(canEditHRRecord('owner', 'staff', true, false)).toBe(true);
});
test('super admins retain the server-approved self-edit exception', () => {
  expect(canEditHRRecord('platform-admin', 'platform-admin', true, true)).toBe(true);
});
test('missing sessions and non-managers cannot edit HR records', () => {
  expect(canEditHRRecord(undefined, 'staff', true, false)).toBe(false);
  expect(canEditHRRecord('staff', 'other-staff', false, false)).toBe(false);
});