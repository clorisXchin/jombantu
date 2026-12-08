-- TEST NGO + Telegram link code (for demo testing only)
-- Run in the Supabase SQL editor of the BOT project (ombphuwvniofspmtmnlj).
-- Not a migration. Delete the test NGO after the demo (see CLEANUP below).
--
-- After running: message @JomBantu_bot and send   /start JBTEST
-- The code works once and expires in 7 days.

with test_ngo as (
  insert into public.ngos (owner_id, name, category, address, registration_no, status)
  values (
    gen_random_uuid(),               -- no real website owner; test only
    '[TEST] Jom Bantu Demo NGO',
    'Food bank',
    'Subang Jaya (test address)',
    'TEST-0000',
    'registered'                     -- approved, so /post works straight away
  )
  returning id
)
insert into public.link_codes (ngo_id, code, expires_at)
select id, 'JBTEST', now() + interval '7 days'
from test_ngo;

-- CLEANUP (run after the demo). Bookings and listings must go before the NGO.
-- delete from public.bookings  where listing_id in (select l.id from public.listings l join public.ngos n on n.id = l.ngo_id where n.name = '[TEST] Jom Bantu Demo NGO');
-- delete from public.listings  where ngo_id in (select id from public.ngos where name = '[TEST] Jom Bantu Demo NGO');
-- delete from public.link_codes where ngo_id in (select id from public.ngos where name = '[TEST] Jom Bantu Demo NGO');
-- delete from public.ngos      where name = '[TEST] Jom Bantu Demo NGO';
