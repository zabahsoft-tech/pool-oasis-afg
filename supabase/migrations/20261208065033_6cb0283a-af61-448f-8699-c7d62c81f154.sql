CREATE OR REPLACE FUNCTION public.normalize_contact_phone(_value text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v text; digits text;
BEGIN
 IF _value IS NULL THEN RETURN NULL; END IF;
 v := btrim(translate(_value, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'));
 IF v = '' THEN RETURN ''; END IF;
 IF length(v) > 40 OR v !~ '^\+?[0-9[:space:]().-]+$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 v := regexp_replace(v, '[[:space:]().-]', '', 'g');
 IF left(v,2) = '00' THEN v := '+' || substr(v,3); END IF;
 IF left(v,1) <> '+' THEN
  IF v ~ '^0[2-7][0-9]{8}$' THEN v := '+93' || substr(v,2);
  ELSIF v ~ '^[2-7][0-9]{8}$' THEN v := '+93' || v;
  ELSE RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 END IF;
 IF v !~ '^\+[1-9][0-9]{6,14}$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 IF left(v,3) = '+93' AND v !~ '^\+93(7[0-9]{8}|([25][0-8]|[34][0-4]|6[0-5])[2-9][0-9]{6})$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.normalize_contact_phone(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_contact_phone(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.validate_contact_phone_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE new_data jsonb := to_jsonb(NEW); old_data jsonb; key text; normalized text;
BEGIN
 IF TG_OP = 'UPDATE' THEN old_data := to_jsonb(OLD); END IF;
 FOREACH key IN ARRAY TG_ARGV LOOP
  IF TG_OP = 'INSERT' OR (new_data->key) IS DISTINCT FROM (old_data->key) THEN
   normalized := public.normalize_contact_phone(new_data->>key);
   new_data := jsonb_set(new_data, ARRAY[key], coalesce(to_jsonb(normalized), 'null'::jsonb));
  END IF;
 END LOOP;
 NEW := jsonb_populate_record(NEW, new_data);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_contact_phone_fields() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_contact_phone_fields() TO authenticated, service_role;
CREATE TRIGGER validate_customer_phone BEFORE INSERT OR UPDATE OF phone, emergency_contact_phone ON public.customers FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone','emergency_contact_phone');
CREATE TRIGGER validate_profile_phone BEFORE INSERT OR UPDATE OF phone, emergency_contact_phone ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone','emergency_contact_phone');
CREATE TRIGGER validate_tenant_phone BEFORE INSERT OR UPDATE OF phone ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone');
CREATE TRIGGER validate_supplier_phone BEFORE INSERT OR UPDATE OF phone ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone');
CREATE TRIGGER validate_partner_phone BEFORE INSERT OR UPDATE OF phone ON public.tenant_partners FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone');
CREATE TRIGGER validate_site_message_phone BEFORE INSERT OR UPDATE OF phone ON public.tenant_site_messages FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('phone');
CREATE TRIGGER validate_support_phone BEFORE INSERT OR UPDATE OF support_phone ON public.platform_settings FOR EACH ROW EXECUTE FUNCTION public.validate_contact_phone_fields('support_phone');