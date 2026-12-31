-- Built-in formats. Custom ones (like a cube's name) are added in the app with
-- "+ Add format". Running this twice is safe: existing names are skipped.

insert into public.formats (name, kind, is_custom, created_by) values
  ('Standard', 'constructed', false, null),
  ('Pioneer', 'constructed', false, null),
  ('Modern', 'constructed', false, null),
  ('Legacy', 'constructed', false, null),
  ('Vintage', 'constructed', false, null),
  ('Pauper', 'constructed', false, null),
  ('Premodern', 'constructed', false, null),
  ('Booster Draft', 'limited', false, null),
  ('Sealed', 'limited', false, null),
  ('Cube', 'cube', false, null),
  ('Commander', 'commander', false, null)
on conflict do nothing;
