begin;

alter table public.collectors
  add column status text not null default 'ACTIVE'
  constraint collectors_status_check check (status in ('ACTIVE', 'INACTIVE'));

commit;
