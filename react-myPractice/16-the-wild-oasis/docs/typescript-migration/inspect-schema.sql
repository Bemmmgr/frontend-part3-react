-- Read-only structure inspection. No application rows are selected.
-- Captured 2026-11-06 from project hzciwqcjkfoilqmbwinx via Supabase SQL Editor.
-- Scope: columns, table constraints and RLS-enabled flags for four public tables.
-- This is not a full schema dump: policies, indexes and triggers are not exported.
with target_tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
    and c.relname in ('cabins', 'bookings', 'guests', 'settings')
)
select jsonb_build_object(
  'schema', 'public',
  'tables', (select jsonb_agg(jsonb_build_object(
    'name', t.relname,
    'rls_enabled', t.relrowsecurity,
    'columns', (select jsonb_agg(jsonb_build_object(
      'name', a.attname,
      'type', format_type(a.atttypid, a.atttypmod),
      'nullable', not a.attnotnull,
      'default', pg_get_expr(d.adbin, d.adrelid),
      'identity', a.attidentity,
      'generated', a.attgenerated
    ) order by a.attnum)
    from pg_attribute a left join pg_attrdef d
      on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped),
    'constraints', (select coalesce(jsonb_agg(jsonb_build_object(
      'name', co.conname, 'kind', co.contype,
      'definition', pg_get_constraintdef(co.oid)
    ) order by co.conname), '[]'::jsonb)
    from pg_constraint co where co.conrelid = t.oid)
  ) order by t.relname) from target_tables t)
) as schema_snapshot;
