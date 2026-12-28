CREATE OR REPLACE FUNCTION public.validate_website_contact_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare content jsonb; item jsonb; url text;
begin
 foreach content in array array[new.draft,new.published] loop
  if content is null then continue; end if;
  if jsonb_typeof(content->'footer'->'social') is not null and jsonb_typeof(content->'footer'->'social') <> 'array' then raise exception 'invalid_contact_settings'; end if;
  if jsonb_array_length(coalesce(content->'footer'->'social','[]'))>20 then raise exception 'invalid_contact_settings'; end if;
  for item in select value from jsonb_array_elements(coalesce(content->'footer'->'social','[]')) loop
   url:=coalesce(item->>'href','');
   if char_length(url)>2048 or url !~* '^https?://[^[:space:]/?#]+[^[:space:]]*$' or char_length(coalesce(item->>'platform','')) not between 1 and 40 then raise exception 'invalid_contact_settings'; end if;
  end loop;
  url:=coalesce(content->'footer'->>'mapUrl','');
  if url<>'' and (char_length(url)>2048 or url !~* '^https?://[^[:space:]/?#]+[^[:space:]]*$') then raise exception 'invalid_contact_settings'; end if;
  url:=coalesce(content->'footer'->>'email','');
  if url<>'' and (char_length(url)>255 or url !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'invalid_contact_settings'; end if;
  -- Telegram channel link shown as a QR code: Telegram addresses only.
  if content ? 'telegram' and jsonb_typeof(content->'telegram') <> 'object' then raise exception 'invalid_contact_settings'; end if;
  url:=coalesce(content->'telegram'->>'url','');
  if url<>'' and (char_length(url)>300 or url !~ '^https://t\.me/(\+[A-Za-z0-9_-]{6,64}|joinchat/[A-Za-z0-9_-]{6,64}|(s/)?[A-Za-z][A-Za-z0-9_]{3,31}(/[0-9]{1,10})?)$') then raise exception 'invalid_contact_settings'; end if;
 end loop;
 return new;
end $function$;