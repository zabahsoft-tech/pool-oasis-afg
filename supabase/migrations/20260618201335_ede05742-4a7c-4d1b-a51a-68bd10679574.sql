ALTER TABLE public.tenants ALTER COLUMN status SET DEFAULT 'active';
UPDATE public.tenants SET status = 'active' WHERE status = 'pending';