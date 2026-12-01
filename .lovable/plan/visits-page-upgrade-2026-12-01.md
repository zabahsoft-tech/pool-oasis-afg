# Visits page upgrade

## What you will get
1. **Live updates** — the "Inside now" list, free keys, free lockers and open tabs refresh instantly when any staff member checks someone in or out (no more 30-second wait).
2. **Cleaner layout**
   - Top strip with live counters: inside now, free keys, free lockers, unpaid tabs.
   - Check-in card split into clear steps: Customer -> Key / Locker -> Payment -> Check in.
   - "Inside now" shown as cards with time spent (live timer), key, locker, tab total and quick actions.
   - Empty states and skeletons while loading.
3. **Quick picks under the search bar** — the empty space shows chips you can click: recent customers, customers with an active membership, and "New customer". Typing still searches by name, code or phone.
4. **Filters on the "Inside now" list** — search box (name, code, key, locker) plus filter chips: All / Pay at exit / Has open tab / Membership / Over 2 hours. Sort by newest or longest inside.
5. **Shared key for several customers** — when checking in, you can add more people (family/group) to the same key and locker. The key stays "in use" until the last person in the group checks out. Each person keeps their own visit, fee and membership use. Group members are shown together with a "Shared key" badge, and you can check out one person or the whole group.

## Technical details
- Migration: change `handle_visit_entry` so marking a key/locker as assigned is idempotent, and `handle_visit_exit` / locker exit only release the key/locker when no other open visit uses it. Allow choosing keys already in an open visit when "shared" is chosen.
- Add `visits`, `pool_keys`, `lockers`, `visit_charges` to `supabase_realtime`; subscribe in `useEffect` with tenant filter on INSERT/UPDATE, invalidating the related queries.
- Check-in mutation loops over the group (one sale + visit per person, same key_id/locker_id).
- Split `Visits.tsx` into smaller pieces (check-in panel, quick picks, open-visits list with filters).
- New text in EN/FA/PS.
- Small test for the "release key only when last group member leaves" rule.
