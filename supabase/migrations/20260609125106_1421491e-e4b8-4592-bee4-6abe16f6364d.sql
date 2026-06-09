
-- Support chat: tenant_admin <-> super_admin
CREATE TABLE public.support_threads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','archived')),
  last_message_at TIMESTAMPTZ,
  last_message_preview TEXT,
  unread_tenant INTEGER NOT NULL DEFAULT 0,
  unread_super INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_threads TO authenticated;
GRANT ALL ON public.support_threads TO service_role;
ALTER TABLE public.support_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_admin sees own thread" ON public.support_threads
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR tenant_id = public.current_tenant_id());
CREATE POLICY "tenant_admin manages own thread" ON public.support_threads
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin')));
CREATE POLICY "update own thread" ON public.support_threads
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin')))
  WITH CHECK (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin')));
CREATE POLICY "super_admin deletes thread" ON public.support_threads
  FOR DELETE TO authenticated USING (public.is_super_admin());

CREATE TABLE public.support_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  thread_id UUID NOT NULL REFERENCES public.support_threads(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('tenant_admin','super_admin')),
  body TEXT,
  attachment_url TEXT,
  attachment_type TEXT CHECK (attachment_type IN ('image','file','voice')),
  attachment_name TEXT,
  attachment_size INTEGER,
  duration_ms INTEGER,
  read_by_tenant_at TIMESTAMPTZ,
  read_by_super_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_support_messages_thread ON public.support_messages(thread_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read own thread messages" ON public.support_messages
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR tenant_id = public.current_tenant_id());
CREATE POLICY "send messages in own thread" ON public.support_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_user_id = auth.uid()
    AND (
      (public.is_super_admin() AND sender_role = 'super_admin')
      OR (
        tenant_id = public.current_tenant_id()
        AND public.has_tenant_role('tenant_admin')
        AND sender_role = 'tenant_admin'
      )
    )
  );
CREATE POLICY "update own thread messages" ON public.support_messages
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR tenant_id = public.current_tenant_id())
  WITH CHECK (public.is_super_admin() OR tenant_id = public.current_tenant_id());
CREATE POLICY "super_admin deletes messages" ON public.support_messages
  FOR DELETE TO authenticated USING (public.is_super_admin());

-- Auto-create thread for tenant if missing
CREATE OR REPLACE FUNCTION public.ensure_support_thread(_tenant_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tid UUID;
BEGIN
  IF NOT (public.is_super_admin() OR _tenant_id = public.current_tenant_id()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  INSERT INTO public.support_threads(tenant_id) VALUES (_tenant_id)
    ON CONFLICT (tenant_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO tid;
  RETURN tid;
END $$;

-- Trigger: bump thread metadata + unread counters on new message
CREATE OR REPLACE FUNCTION public.support_message_after_insert()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE preview TEXT;
BEGIN
  preview := COALESCE(NULLIF(NEW.body,''),
    CASE NEW.attachment_type
      WHEN 'image' THEN '📷 Image'
      WHEN 'voice' THEN '🎤 Voice message'
      WHEN 'file'  THEN '📎 ' || COALESCE(NEW.attachment_name,'File')
      ELSE 'New message'
    END);
  UPDATE public.support_threads
     SET last_message_at = NEW.created_at,
         last_message_preview = LEFT(preview, 140),
         unread_super  = unread_super  + CASE WHEN NEW.sender_role = 'tenant_admin' THEN 1 ELSE 0 END,
         unread_tenant = unread_tenant + CASE WHEN NEW.sender_role = 'super_admin'  THEN 1 ELSE 0 END,
         updated_at = now()
   WHERE id = NEW.thread_id;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_support_message_after_insert
  AFTER INSERT ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.support_message_after_insert();

-- Mark-as-read RPC
CREATE OR REPLACE FUNCTION public.mark_support_read(_thread_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE th public.support_threads%ROWTYPE;
BEGIN
  SELECT * INTO th FROM public.support_threads WHERE id = _thread_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF public.is_super_admin() THEN
    UPDATE public.support_messages
       SET read_by_super_at = now()
     WHERE thread_id = _thread_id AND read_by_super_at IS NULL AND sender_role = 'tenant_admin';
    UPDATE public.support_threads SET unread_super = 0 WHERE id = _thread_id;
  ELSIF th.tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin') THEN
    UPDATE public.support_messages
       SET read_by_tenant_at = now()
     WHERE thread_id = _thread_id AND read_by_tenant_at IS NULL AND sender_role = 'super_admin';
    UPDATE public.support_threads SET unread_tenant = 0 WHERE id = _thread_id;
  END IF;
END $$;

-- Clear thread (super-admin only) — DB side; storage cleanup happens via edge function
CREATE OR REPLACE FUNCTION public.clear_support_thread(_thread_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  DELETE FROM public.support_messages WHERE thread_id = _thread_id;
  UPDATE public.support_threads
     SET last_message_at = NULL, last_message_preview = NULL,
         unread_super = 0, unread_tenant = 0, updated_at = now()
   WHERE id = _thread_id;
END $$;

-- Realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.support_threads;
ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages;
ALTER TABLE public.support_threads REPLICA IDENTITY FULL;
ALTER TABLE public.support_messages REPLICA IDENTITY FULL;

-- Push subscriptions
CREATE TABLE public.push_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own subscriptions" ON public.push_subscriptions
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Storage RLS for support-attachments bucket
-- Path: {tenant_id}/{thread_id}/{filename}
CREATE POLICY "support attach read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'support-attachments'
    AND (
      public.is_super_admin()
      OR (split_part(name, '/', 1)::uuid = public.current_tenant_id())
    )
  );
CREATE POLICY "support attach write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'support-attachments'
    AND (
      public.is_super_admin()
      OR (
        split_part(name, '/', 1)::uuid = public.current_tenant_id()
        AND public.has_tenant_role('tenant_admin')
      )
    )
  );
CREATE POLICY "support attach delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'support-attachments'
    AND (
      public.is_super_admin()
      OR (
        split_part(name, '/', 1)::uuid = public.current_tenant_id()
        AND public.has_tenant_role('tenant_admin')
      )
    )
  );
