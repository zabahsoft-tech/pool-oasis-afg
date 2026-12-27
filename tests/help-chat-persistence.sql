DO $$
DECLARE c uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); r jsonb; ok boolean; before_count bigint;
BEGIN
SELECT count(*) INTO before_count FROM public.help_conversations;
BEGIN
 INSERT INTO public.help_conversations(id,visitor_hash) VALUES(c,repeat('b',64));
 r:=public.help_chat_begin(c,a,'How do I record attendance?','en',NULL,false);
 IF (r->>'turn')::int<>1 THEN RAISE EXCEPTION 'first turn failed'; END IF;
 BEGIN
  PERFORM public.help_chat_begin(c,b,'Another question','en',NULL,false);
  RAISE EXCEPTION 'concurrent send was accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'chat_busy' THEN RAISE; END IF; END;
 r:=public.help_chat_begin(c,a,'Repeated request','en',NULL,false);
 IF (r->>'duplicate')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'duplicate send was accepted'; END IF;
 ok:=public.help_chat_checkpoint(c,a,'Saved partial answer','[]','failed','failed');
 IF NOT ok THEN RAISE EXCEPTION 'failed answer not saved'; END IF;
 r:=public.help_chat_begin(c,b,'Retry','en',1,false);
 IF (r->>'turn')::int<>1 THEN RAISE EXCEPTION 'retry duplicated turn'; END IF;
 r:=public.help_chat_begin(c,a,'Original replay','en',NULL,false);
 IF (r->>'duplicate')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'original replay duplicated after retry'; END IF;
 ok:=public.help_chat_checkpoint(c,b,'Complete answer','[]','complete',NULL);
 IF NOT ok OR NOT EXISTS(SELECT 1 FROM public.help_chat_messages WHERE conversation_id=c AND role='assistant' AND status='complete' AND body='Complete answer') THEN RAISE EXCEPTION 'complete answer not saved'; END IF;
 a:=gen_random_uuid();PERFORM public.help_chat_begin(c,a,'Next question','en',NULL,false);
 PERFORM public.help_chat_checkpoint(c,a,'Partial','[]','failed','failed');
 IF NOT EXISTS(SELECT 1 FROM public.help_chat_messages WHERE conversation_id=c AND turn=1 AND body='Complete answer') THEN RAISE EXCEPTION 'older answer erased'; END IF;
 a:=gen_random_uuid();PERFORM public.help_chat_begin(c,a,'In-flight question','en',NULL,false);
 PERFORM public.help_chat_delete(c,NULL);
 ok:=public.help_chat_checkpoint(c,a,'Late output','[]','complete',NULL);
 IF ok OR EXISTS(SELECT 1 FROM public.help_chat_messages WHERE conversation_id=c) OR EXISTS(SELECT 1 FROM public.help_chat_requests WHERE conversation_id=c) THEN RAISE EXCEPTION 'deletion race recreated history'; END IF;
 RAISE SQLSTATE 'ZY001' USING MESSAGE='rollback tests';
EXCEPTION WHEN SQLSTATE 'ZY001' THEN NULL;
END;
IF (SELECT count(*) FROM public.help_conversations)<>before_count THEN RAISE EXCEPTION 'test records remain'; END IF;
RAISE NOTICE 'PASS: locked sends, durable deduplication, retry, persistence, earlier history and deletion race; all test changes rolled back';
END $$;
