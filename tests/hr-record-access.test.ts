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
import { canEditHRSalary } from '../src/lib/hr/recordAccess';
test('an owner with no other manager can set their own salary', () => {
  expect(canEditHRSalary('owner', 'owner', true, false, true)).toBe(true);
});
test('an owner with another manager in the pool cannot set their own salary', () => {
  expect(canEditHRSalary('owner', 'owner', true, false, false)).toBe(false);
});
test('a sole owner still cannot correct their own attendance', () => {
  expect(canEditHRRecord('owner', 'owner', true, false)).toBe(false);
});
