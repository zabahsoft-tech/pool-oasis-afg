CREATE TABLE public.help_chat_requests (conversation_id uuid NOT NULL REFERENCES public.help_conversations(id) ON DELETE CASCADE,request_id uuid NOT NULL,turn integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(conversation_id,request_id));
GRANT ALL ON public.help_chat_requests TO service_role;
ALTER TABLE public.help_chat_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY help_chat_requests_service ON public.help_chat_requests TO service_role USING(true) WITH CHECK(true);
CREATE OR REPLACE FUNCTION public.help_chat_begin(_id uuid,_request uuid,_question text,_lang text,_retry integer DEFAULT NULL,_privileged boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE c public.help_conversations; n integer; previous public.help_chat_messages; BEGIN
SELECT * INTO c FROM public.help_conversations WHERE id=_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
SELECT turn INTO n FROM public.help_chat_requests WHERE conversation_id=_id AND request_id=_request;
IF FOUND THEN RETURN jsonb_build_object('duplicate',true,'turn',n); END IF;
IF c.active_request IS NOT NULL AND c.active_until>now() THEN RAISE EXCEPTION 'chat_busy'; END IF;
UPDATE public.help_chat_messages SET status='interrupted',error_code='interrupted' WHERE conversation_id=_id AND status='pending';
IF _retry IS NOT NULL THEN
 SELECT * INTO previous FROM public.help_chat_messages WHERE conversation_id=_id AND turn=_retry AND role='assistant';
 IF NOT FOUND OR previous.status NOT IN ('failed','interrupted') OR _retry<>c.next_turn THEN RAISE EXCEPTION 'invalid_retry'; END IF;
 n:=_retry;
 SELECT body INTO _question FROM public.help_chat_messages WHERE conversation_id=_id AND turn=n AND role='user';
 UPDATE public.help_chat_messages SET body='',sources='[]',status='pending',error_code=NULL,request_id=_request,privileged=_privileged WHERE conversation_id=_id AND turn=n AND role='assistant';
ELSE
 n:=c.next_turn+1;
 INSERT INTO public.help_chat_messages(conversation_id,turn,role,body,privileged,request_id) VALUES(_id,n,'user',_question,_privileged,_request);
 INSERT INTO public.help_chat_messages(conversation_id,turn,role,status,privileged,request_id) VALUES(_id,n,'assistant','pending',_privileged,_request);
END IF;
INSERT INTO public.help_chat_requests(conversation_id,request_id,turn) VALUES(_id,_request,n);
UPDATE public.help_conversations SET next_turn=greatest(next_turn,n),title=CASE WHEN title='' THEN _question ELSE title END,lang=_lang,active_request=_request,active_until=now()+interval '10 minutes' WHERE id=_id;
RETURN jsonb_build_object('duplicate',false,'turn',n,'question',_question); END $$;