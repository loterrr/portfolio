create table if not exists public.visits (
  id bigint generated always as identity primary key,
  visitor_id text not null references public.visitors(id) on delete cascade,
  city text not null default 'Unknown' check (char_length(city) between 1 and 80),
  province text not null default 'Unknown' check (char_length(province) between 1 and 80),
  country text not null default 'Unknown' check (char_length(country) between 1 and 80),
  visited_at bigint not null
);

create index if not exists visits_visitor_time on public.visits (visitor_id, visited_at desc);
create index if not exists visits_visited_at on public.visits (visited_at desc);

alter table public.visits enable row level security;
