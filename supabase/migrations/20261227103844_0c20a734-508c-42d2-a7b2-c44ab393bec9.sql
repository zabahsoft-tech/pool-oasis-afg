CREATE TABLE public.help_conversations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_user_id uuid, visitor_hash text, title text NOT NULL DEFAULT '', lang text NOT NULL DEFAULT 'en', next_turn integer NOT NULL DEFAULT 0, active_request uuid, active_until timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.help_conversations TO service_role;
ALTER TABLE public.help_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY help_conversations_service ON public.help_conversations TO service_role USING (true) WITH CHECK (true);
CREATE INDEX help_conversations_owner_idx ON public.help_conversations(owner_user_id, updated_at DESC);
CREATE INDEX help_conversations_visitor_idx ON public.help_conversations(visitor_hash, updated_at DESC);
CREATE TABLE public.help_chat_messages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.help_conversations(id) ON DELETE CASCADE, turn integer NOT NULL, role text NOT NULL, body text NOT NULL DEFAULT '', sources jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'complete', error_code text, privileged boolean NOT NULL DEFAULT false, request_id uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(conversation_id,turn,role));
GRANT ALL ON public.help_chat_messages TO service_role;
ALTER TABLE public.help_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY help_chat_messages_service ON public.help_chat_messages TO service_role USING(true) WITH CHECK(true);
CREATE INDEX help_chat_messages_conversation_idx ON public.help_chat_messages(conversation_id,turn);
CREATE INDEX help_chat_messages_request_idx ON public.help_chat_messages(conversation_id,request_id);
CREATE OR REPLACE FUNCTION private.help_chat_validate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF TG_TABLE_NAME='help_conversations' THEN
 IF (NEW.owner_user_id IS NULL) = (NEW.visitor_hash IS NULL) OR NEW.lang NOT IN ('en','fa-AF','ps') OR length(NEW.title)>1000 OR (NEW.visitor_hash IS NOT NULL AND NEW.visitor_hash !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'invalid_chat'; END IF;
ELSE
 IF NEW.role NOT IN ('user','assistant') OR NEW.status NOT IN ('pending','complete','interrupted','failed') OR length(NEW.body)>16000 OR jsonb_typeof(NEW.sources)<>'array' OR (NEW.role='user' AND (length(NEW.body)<1 OR length(NEW.body)>1000)) THEN RAISE EXCEPTION 'invalid_message'; END IF;
END IF;
NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER help_conversations_validate BEFORE INSERT OR UPDATE ON public.help_conversations FOR EACH ROW EXECUTE FUNCTION private.help_chat_validate();
CREATE TRIGGER help_chat_messages_validate BEFORE INSERT OR UPDATE ON public.help_chat_messages FOR EACH ROW EXECUTE FUNCTION private.help_chat_validate();
CREATE OR REPLACE FUNCTION public.help_chat_begin(_id uuid,_request uuid,_question text,_lang text,_retry integer DEFAULT NULL,_privileged boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE c public.help_conversations; n integer; previous public.help_chat_messages; BEGIN
SELECT * INTO c FROM public.help_conversations WHERE id=_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
SELECT * INTO previous FROM public.help_chat_messages WHERE conversation_id=_id AND request_id=_request AND role='assistant';
IF FOUND THEN RETURN jsonb_build_object('duplicate',true,'message',to_jsonb(previous)); END IF;
IF c.active_request IS NOT NULL AND c.active_until>now() THEN RAISE EXCEPTION 'chat_busy'; END IF;
UPDATE public.help_chat_messages SET status='interrupted',error_code='interrupted' WHERE conversation_id=_id AND status='pending';
IF _retry IS NOT NULL THEN
 SELECT * INTO previous FROM public.help_chat_messages WHERE conversation_id=_id AND turn=_retry AND role='assistant';
 IF NOT FOUND OR previous.status NOT IN ('failed','interrupted') THEN RAISE EXCEPTION 'invalid_retry'; END IF;
 n:=_retry;
 SELECT body INTO _question FROM public.help_chat_messages WHERE conversation_id=_id AND turn=n AND role='user';
 UPDATE public.help_chat_messages SET body='',sources='[]',status='pending',error_code=NULL,request_id=_request,privileged=_privileged WHERE conversation_id=_id AND turn=n AND role='assistant';
ELSE
 n:=c.next_turn+1;
 INSERT INTO public.help_chat_messages(conversation_id,turn,role,body,privileged,request_id) VALUES(_id,n,'user',_question,_privileged,_request);
 INSERT INTO public.help_chat_messages(conversation_id,turn,role,status,privileged,request_id) VALUES(_id,n,'assistant','pending',_privileged,_request);
END IF;
UPDATE public.help_conversations SET next_turn=greatest(next_turn,n),title=CASE WHEN title='' THEN _question ELSE title END,lang=_lang,active_request=_request,active_until=now()+interval '10 minutes' WHERE id=_id;
RETURN jsonb_build_object('duplicate',false,'turn',n,'question',_question); END $$;
CREATE OR REPLACE FUNCTION public.help_chat_checkpoint(_id uuid,_request uuid,_body text,_sources jsonb,_status text DEFAULT 'pending',_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE c public.help_conversations; BEGIN
SELECT * INTO c FROM public.help_conversations WHERE id=_id FOR UPDATE;
IF NOT FOUND OR c.active_request IS DISTINCT FROM _request THEN RETURN false; END IF;
UPDATE public.help_chat_messages SET body=_body,sources=_sources,status=_status,error_code=_error WHERE conversation_id=_id AND request_id=_request AND role='assistant';
UPDATE public.help_conversations SET active_request=CASE WHEN _status='pending' THEN _request ELSE NULL END,active_until=CASE WHEN _status='pending' THEN now()+interval '10 minutes' ELSE NULL END WHERE id=_id;
RETURN true; END $$;
REVOKE ALL ON FUNCTION public.help_chat_begin(uuid,uuid,text,text,integer,boolean),public.help_chat_checkpoint(uuid,uuid,text,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.help_chat_begin(uuid,uuid,text,text,integer,boolean),public.help_chat_checkpoint(uuid,uuid,text,jsonb,text,text) TO service_role;
REVOKE ALL ON FUNCTION private.help_chat_validate() FROM PUBLIC,anon,authenticated;