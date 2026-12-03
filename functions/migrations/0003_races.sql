-- Race pages: race series (a race across the years), stage slugs and order, and the season calendar of uci.org.
-- Documented in functions/SCHEMA.md, sections "Race series", "Stages" and "Calendar".
-- Filled by `yarn series` (race_series, competition.series_id, race.stage_slug, race.stage_order) and
-- `yarn collect:calendar` (calendar_entry).

-- A race across the years: one row per series, its competitions are its editions.
create table race_series (
    id integer generated always as identity primary key,
    slug text not null unique,
    name text not null,
    kind text not null check (kind in ('race', 'national_championship', 'continental_championship', 'world_championship', 'olympic')),
    country_code text,
    country_iso2 text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Former slugs of a series, to redirect (301) to its current slug.
create table race_series_slug_history (
    slug text primary key,
    series_id integer not null references race_series (id) on delete cascade,
    replaced_at timestamptz not null default now()
);
create index race_series_slug_history_series_idx on race_series_slug_history (series_id);

alter table competition add column series_id integer references race_series (id);
-- The edition of a competition: calendar year of its first day.
alter table competition add column edition_year integer generated always as (extract(year from start_date)::int) stored;
create index competition_series_start_idx on competition (series_id, start_date);
-- Not unique: a national championship or the Olympic Games store the road race and the time trial apart.
create index competition_series_year_idx on competition (series_id, edition_year);

-- URL slug of a stage-like race inside its competition (prologue, etape-1, etape-1a, classement-general,
-- contre-la-montre), and its order among the stages.
alter table race add column stage_slug text;
alter table race add column stage_order integer;
create index race_competition_date_idx on race (competition_id, date);
create unique index race_competition_stage_slug_idx on race (competition_id, stage_slug) where stage_slug is not null;

-- The season calendar as uci.org publishes it (past and upcoming men elite road competitions).
create table calendar_entry (
    id integer generated always as identity primary key,
    source text not null default 'uci_org',
    source_id text not null,
    name text not null,
    class_code text,
    country_code text,
    country_iso2 text,
    venue text,
    start_date date not null,
    end_date date not null,
    season integer not null,
    competition_id integer references competition (id) on delete set null,
    series_id integer references race_series (id) on delete set null,
    cancelled boolean not null default false,
    fetched_at timestamptz not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (source, source_id)
);
create index calendar_entry_season_idx on calendar_entry (season, start_date);
create index calendar_entry_competition_idx on calendar_entry (competition_id);
create index calendar_entry_series_idx on calendar_entry (series_id);
