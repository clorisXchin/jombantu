-- PART 1 of 2: run this first, by itself, in the SQL Editor of project ombphuwvniofspmtmnlj.
-- Adds the website's role names to the existing role list.
-- (Postgres needs new list values saved before part 2 can use them.)
-- Safe to run more than once. Changes no existing rows.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role' and typnamespace = 'public'::regnamespace) then
    create type public.app_role as enum ('admin', 'ngo', 'volunteer');
  end if;
end $$;

alter type public.app_role add value if not exists 'ngo';
alter type public.app_role add value if not exists 'volunteer';
