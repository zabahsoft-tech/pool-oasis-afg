CREATE OR REPLACE FUNCTION public.enforce_slot_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE cap integer; taken integer;
BEGIN
  IF NEW.status NOT IN ('reserved','checked_in') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('reserved','checked_in')
     AND OLD.session_slot_id = NEW.session_slot_id THEN
    RETURN NEW;
  END IF;
  -- Lock the session so two bookings cannot take the last place together.
  SELECT capacity INTO cap FROM public.session_slots WHERE id = NEW.session_slot_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'slot_unavailable'; END IF;
  SELECT count(*) INTO taken FROM public.reservations
   WHERE session_slot_id = NEW.session_slot_id
     AND status IN ('reserved','checked_in')
     AND id <> NEW.id;
  IF taken >= cap THEN RAISE EXCEPTION 'slot_full'; END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.enforce_slot_capacity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reservations_enforce_capacity ON public.reservations;
CREATE TRIGGER reservations_enforce_capacity
BEFORE INSERT OR UPDATE OF status, session_slot_id ON public.reservations
FOR EACH ROW EXECUTE FUNCTION public.enforce_slot_capacity();

CREATE OR REPLACE FUNCTION public.guard_slot_capacity_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE taken integer;
BEGIN
  IF NEW.capacity < OLD.capacity THEN
    SELECT count(*) INTO taken FROM public.reservations
     WHERE session_slot_id = NEW.id AND status IN ('reserved','checked_in');
    IF taken > NEW.capacity THEN RAISE EXCEPTION 'capacity_below_booked'; END IF;
  END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.guard_slot_capacity_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS session_slots_guard_capacity ON public.session_slots;
CREATE TRIGGER session_slots_guard_capacity
BEFORE UPDATE OF capacity ON public.session_slots
FOR EACH ROW EXECUTE FUNCTION public.guard_slot_capacity_change();