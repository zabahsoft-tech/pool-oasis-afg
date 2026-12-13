CREATE OR REPLACE FUNCTION public.normalize_contact_phone(_value text)
 RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $function$
DECLARE v text;
BEGIN
 IF _value IS NULL THEN RETURN NULL; END IF;
 v := regexp_replace(_value, '[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u061C]', '', 'g');
 v := regexp_replace(v, '[\u00A0\u202F]', ' ', 'g');
 v := btrim(translate(v, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩＋', '01234567890123456789+'));
 IF v = '' THEN RETURN ''; END IF;
 IF v ~ '^[0-9[:space:]().-]+\+$' THEN v := '+' || btrim(left(v, length(v)-1)); END IF;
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
END $function$;