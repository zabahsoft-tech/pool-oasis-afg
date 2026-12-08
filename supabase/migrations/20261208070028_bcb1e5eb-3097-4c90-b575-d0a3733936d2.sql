CREATE OR REPLACE FUNCTION public.normalize_contact_phone(_value text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v text;
BEGIN
 IF _value IS NULL THEN RETURN NULL; END IF;
 v := btrim(translate(_value, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'));
 IF v = '' THEN RETURN ''; END IF;
 IF length(v)>40 OR v !~ '^\+?[0-9[:space:]().-]+$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 v := regexp_replace(v, '[[:space:]().-]', '', 'g');
 IF left(v,2)='00' THEN v:='+'||substr(v,3); END IF;
 IF left(v,1)<>'+' THEN
  IF v ~ '^0[2-7][0-9]{8}$' THEN v:='+93'||substr(v,2);
  ELSIF v ~ '^[2-7][0-9]{8}$' THEN v:='+93'||v;
  ELSE RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 END IF;
 IF v !~ '^\+[1-9][0-9]{6,14}$' OR v !~ '^\+(1|7|20|27|30|31|32|33|34|36|39|40|41|43|44|45|46|47|48|49|51|52|53|54|55|56|57|58|60|61|62|63|64|65|66|81|82|84|86|90|91|92|93|94|95|98|211|212|213|216|218|220|221|222|223|224|225|226|227|228|229|230|231|232|233|234|235|236|237|238|239|240|241|242|243|244|245|246|247|248|249|250|251|252|253|254|255|256|257|258|260|261|262|263|264|265|266|267|268|269|290|291|297|298|299|350|351|352|353|354|355|356|357|358|359|370|371|372|373|374|375|376|377|378|380|381|382|383|385|386|387|389|420|421|423|500|501|502|503|504|505|506|507|508|509|590|591|592|593|594|595|596|597|598|599|670|672|673|674|675|676|677|678|679|680|681|682|683|685|686|687|688|689|690|691|692|800|808|850|852|853|855|856|870|878|880|881|882|883|886|888|960|961|962|963|964|965|966|967|968|970|971|972|973|974|975|976|977|979|992|993|994|995|996|998)[0-9]+$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 IF left(v,3)='+93' AND v !~ '^\+93(7[0-9]{8}|([25][0-8]|[34][0-4]|6[0-5])[2-9][0-9]{6})$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 IF left(v,2)='+1' AND v !~ '^\+1[2-9][0-9]{9}$' THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
 RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.normalize_json_contact_phones(_new jsonb, _old jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE result jsonb; key text; val jsonb; idx integer:=0; text_value text; phone text;
BEGIN
 IF _new IS NOT DISTINCT FROM _old THEN RETURN _new; END IF;
 IF jsonb_typeof(_new)='object' THEN
  result:='{}'::jsonb;
  FOR key,val IN SELECT * FROM jsonb_each(_new) LOOP
   IF key ~ '(^|_)phone$|^whatsapp$' AND val IS DISTINCT FROM (_old->key) THEN
    IF jsonb_typeof(val) NOT IN ('string','null') THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
    text_value:=val#>>'{}';
    IF key='whatsapp' AND text_value ~ '^https?://' THEN
     phone:=substring(text_value from '^https?://wa[.]me/([0-9]+)(?:[?].*)?$');
     IF phone IS NULL THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE='22023'; END IF;
     text_value:='+'||phone;
    END IF;
    val:=coalesce(to_jsonb(public.normalize_contact_phone(text_value)),'null'::jsonb);
   ELSE val:=public.normalize_json_contact_phones(val,_old->key); END IF;
   result:=result||jsonb_build_object(key,val);
  END LOOP;
  RETURN result;
 ELSIF jsonb_typeof(_new)='array' THEN
  result:='[]'::jsonb;
  FOR val IN SELECT * FROM jsonb_array_elements(_new) LOOP
   result:=result||jsonb_build_array(public.normalize_json_contact_phones(val,_old->idx)); idx:=idx+1;
  END LOOP;
  RETURN result;
 END IF;
 RETURN _new;
END $$;
REVOKE ALL ON FUNCTION public.normalize_json_contact_phones(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_json_contact_phones(jsonb,jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.validate_json_contact_phone_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE data jsonb:=to_jsonb(NEW); previous jsonb; key text;
BEGIN
 IF TG_OP='UPDATE' THEN previous:=to_jsonb(OLD); END IF;
 FOREACH key IN ARRAY TG_ARGV LOOP
  data:=jsonb_set(data,ARRAY[key],coalesce(public.normalize_json_contact_phones(data->key,previous->key),'null'::jsonb));
 END LOOP;
 NEW:=jsonb_populate_record(NEW,data); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_json_contact_phone_fields() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_json_contact_phone_fields() TO authenticated,service_role;
CREATE TRIGGER validate_site_theme_phones BEFORE INSERT OR UPDATE OF theme ON public.tenant_sites FOR EACH ROW EXECUTE FUNCTION public.validate_json_contact_phone_fields('theme');
CREATE TRIGGER validate_site_page_phones BEFORE INSERT OR UPDATE OF draft,published ON public.tenant_site_pages FOR EACH ROW EXECUTE FUNCTION public.validate_json_contact_phone_fields('draft','published');
CREATE TRIGGER validate_landing_phones BEFORE INSERT OR UPDATE OF draft,published ON public.landing_content FOR EACH ROW EXECUTE FUNCTION public.validate_json_contact_phone_fields('draft','published');

CREATE OR REPLACE FUNCTION public.purchase_customer_membership(_customer_id uuid, _package_id uuid, _discount_percent numeric, _payment_method public.payment_method)
RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE p public.packages; v_sale_id uuid; net_price integer; t uuid:=public.current_tenant_id();
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _discount_percent IS NULL OR _discount_percent::text IN ('NaN','Infinity','-Infinity') OR _discount_percent<0 OR _discount_percent>100 THEN RAISE EXCEPTION 'invalid_discount'; END IF;
 PERFORM 1 FROM public.customers WHERE id=_customer_id AND tenant_id=t AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
 SELECT * INTO p FROM public.packages WHERE id=_package_id AND tenant_id=t AND active=true FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'package_not_available'; END IF;
 net_price:=round(p.price*(100-_discount_percent)/100)::integer;
 v_sale_id:=public.create_pos_sale(_customer_id,_payment_method,0,jsonb_build_array(jsonb_build_object('kind','membership','package_id',p.id,'qty',1,'unit_price',net_price)));
 UPDATE public.memberships SET discount_percent_snapshot=_discount_percent WHERE id IN (SELECT membership_id FROM public.sale_items WHERE sale_id=v_sale_id AND membership_id IS NOT NULL);
 RETURN v_sale_id;
END $$;

DO $$ DECLARE bad text; BEGIN
 ASSERT public.normalize_contact_phone('۰۷۰۱۲۳۴۵۶۷')='+93701234567';
 ASSERT public.normalize_contact_phone('+44 20 7946 0018')='+442079460018';
 ASSERT public.normalize_contact_phone('')='';
 FOREACH bad IN ARRAY ARRAY['123','070123456','07012345678','0801234567','+999123456789','call 0701234567','0701234567;DROP TABLE'] LOOP
  BEGIN PERFORM public.normalize_contact_phone(bad); RAISE EXCEPTION 'invalid phone accepted: %',bad; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 END LOOP;
 ASSERT public.normalize_json_contact_phones('{"phone":"0701234567"}'::jsonb)->>'phone'='+93701234567';
 ASSERT public.normalize_json_contact_phones('{"phone":"legacy","title":"new"}'::jsonb,'{"phone":"legacy","title":"old"}'::jsonb)->>'phone'='legacy';
 ASSERT round(5*(100-90::numeric)/100)=1;
END $$;