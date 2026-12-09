import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
const sql = readFileSync(new URL('../supabase/migrations/20261209071846_7e1851b8-acb6-493b-83b5-3e3a8c8cbcec.sql', import.meta.url), 'utf8');
describe('pool-wide calendar permissions', () => {
  it('keeps one shared row per tenant rather than one preference per user', () => {
    expect(sql).toContain('tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id)');
    expect(sql).not.toContain('user_id uuid');
  });
  it('requires active users and current-tenant membership to read calendar settings', () => {
    const policy = sql.split('CREATE POLICY calendar_read')[1].split('CREATE POLICY calendar_create')[0];
    expect(policy).toContain('TO authenticated');
    expect(policy).toContain('AND active');
    expect(policy).toContain('tenant_id = public.current_tenant_id()');
  });
  it('limits create and update to active owners or super admins and does not allow deletion', () => {
    for (const name of ['calendar_create', 'calendar_update']) {
      const policy = sql.split(`CREATE POLICY ${name}`)[1].split('CREATE ')[0];
      expect(policy).toContain('TO authenticated');
      expect(policy).toContain('AND active');
      expect(policy).toContain("public.has_tenant_role('tenant_admin')");
      expect(policy).toContain('public.is_super_admin()');
      expect(policy).toContain('tenant_id = public.current_tenant_id()');
    }
    expect(sql).toContain('GRANT SELECT, INSERT, UPDATE ON public.tenant_calendar_settings TO authenticated');
    expect(sql).not.toContain('GRANT DELETE');
  });
});
