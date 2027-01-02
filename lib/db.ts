import { rootCertificates } from "node:tls";
import { Pool, PoolClient, PoolConfig, types } from "pg";
import { SUPABASE_CA } from "./supabase-ca";

types.setTypeParser(20, Number); // bigint
types.setTypeParser(1700, Number); // numeric

const adres =
  process.env.SPELKAST_DATABASE_URL || process.env.SPELKAST_POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

// Supabase tekent met een eigen certificaat. De ssl-instellingen in het adres zouden onze controle overschrijven, dus die gaan eruit.
export function verbinding(a: string): PoolConfig {
  const u = new URL(a);
  if (!/\.supabase\.(com|co)$/.test(u.hostname)) return { connectionString: a };
  for (const k of [...u.searchParams.keys()]) if (k.startsWith("ssl") || k === "supa") u.searchParams.delete(k);
  return { connectionString: u.toString(), ssl: { ca: [...rootCertificates, ...SUPABASE_CA], rejectUnauthorized: true } };
}

let pool: Pool | null = null;
let klaar: Promise<void> | null = null;

// Row level security zonder regels: alleen deze server kan bij de tabellen, niet de openbare API die Supabase erbij levert.
const SCHEMA = `
create table if not exists leden (
  id serial primary key, naam text not null, email text not null unique, kleur int not null default 0,
  beheerder boolean not null default false, actief boolean not null default true, gemaakt timestamptz not null default now());
create table if not exists inlogcodes (
  id serial primary key, lid_id int not null references leden(id) on delete cascade, code_hash text not null, link_hash text not null unique,
  verloopt timestamptz not null, pogingen int not null default 0, gebruikt boolean not null default false, gemaakt timestamptz not null default now());
create table if not exists sessies (
  hash text primary key, lid_id int not null references leden(id) on delete cascade, gemaakt timestamptz not null default now(), gezien timestamptz not null default now());
create table if not exists puzzels (
  spel text not null, dag text not null, bron text not null, data jsonb not null, primary key (spel, dag));
create table if not exists dagspellen (
  lid_id int not null references leden(id) on delete cascade, spel text not null, dag text not null,
  begonnen timestamptz not null default now(), klaar boolean not null default false, ms int, gewonnen boolean, punten int,
  zetten jsonb not null default '[]', samenvatting text, primary key (lid_id, spel, dag));
create table if not exists partijen (
  id serial primary key, spel text not null, status text not null default 'bezig', stand jsonb not null, versie int not null default 1,
  door int not null references leden(id), gemaakt timestamptz not null default now(), bijgewerkt timestamptz not null default now());
create table if not exists partij_spelers (
  partij_id int not null references partijen(id) on delete cascade, lid_id int not null references leden(id), volgorde int not null,
  aan_zet boolean not null default false, score int, plek int, punten int, primary key (partij_id, lid_id));
create table if not exists suggesties (
  id serial primary key, lid_id int not null references leden(id) on delete cascade, tekst text not null, status text not null default 'open', gemaakt timestamptz not null default now());
create table if not exists stemmen (
  suggestie_id int not null references suggesties(id) on delete cascade, lid_id int not null references leden(id) on delete cascade, primary key (suggestie_id, lid_id));
create table if not exists instellingen (naam text primary key, waarde jsonb not null);
create table if not exists webpush (
  endpoint text primary key, lid_id int not null references leden(id) on delete cascade, sleutels jsonb not null, gemaakt timestamptz not null default now());
create table if not exists verstuurd (
  lid_id int not null references leden(id) on delete cascade, melding text not null, gemaakt timestamptz not null default now(), primary key (lid_id, melding));
create table if not exists kamers (
  id serial primary key, naam text not null, code text not null unique, door int references leden(id) on delete set null,
  gemaakt timestamptz not null default now(), gestart text);
create table if not exists kamerleden (
  id serial primary key, kamer_id int not null references kamers(id) on delete cascade, lid_id int not null references leden(id) on delete cascade,
  sinds text not null, tot text, beheerder boolean not null default false);
create unique index if not exists kamerleden_nu on kamerleden (kamer_id, lid_id) where tot is null;
create index if not exists kamerleden_lid on kamerleden (lid_id);
create table if not exists aanmeldingen (ip text not null, email text not null, gemaakt timestamptz not null default now());
create index if not exists aanmeldingen_ip on aanmeldingen (ip, gemaakt);
create table if not exists codepogingen (email text not null, ip text not null, gemaakt timestamptz not null default now());
create index if not exists codepogingen_email on codepogingen (email, gemaakt);
create index if not exists codepogingen_ip on codepogingen (ip, gemaakt);
create table if not exists kamerpogingen (lid_id int not null references leden(id) on delete cascade, gemaakt timestamptz not null default now());
create table if not exists uitnodigpogingen (ip text not null, gemaakt timestamptz not null default now());
create index if not exists uitnodigpogingen_ip on uitnodigpogingen (ip, gemaakt);
create table if not exists puzzelmeldingen (spel text not null, bron text not null, lid_id int not null references leden(id) on delete cascade, gemaakt timestamptz not null default now(), primary key (spel, bron, lid_id));
create index if not exists partij_spelers_lid on partij_spelers (lid_id);
create index if not exists dagspellen_dag on dagspellen (dag);
-- Negenbord en Vlaggenroof zijn eruit gehaald (1.11.0): lopende partijen vervallen.
update partijen set status = 'vervallen', versie = versie + 1, bijgewerkt = now() where spel in ('negenbord', 'vlaggenroof') and status = 'bezig';
-- Raad het geluid had in 1.10.0 vier keuzes. Die puzzels en zetten passen niet meer; wie toen speelde, mag het nieuwe spel spelen.
delete from puzzels where spel = 'geluid' and not (data ? 'lijst');
delete from dagspellen where spel = 'geluid' and jsonb_typeof(zetten -> 0) = 'object';
do $$ declare t text; k int; d int; begin
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'bevestigd') then
    alter table leden add column bevestigd boolean not null default true;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'avatar') then
    alter table leden add column avatar text not null default '';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'favorieten') then
    alter table leden add column favorieten jsonb not null default '{}';
  end if;
  -- Partijen die al liepen, krijgen vanaf dit moment de volle bedenktijd.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'partij_spelers' and column_name = 'sinds') then
    alter table partij_spelers add column sinds timestamptz not null default now();
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'partijen' and column_name = 'verlopen') then
    alter table partijen add column verlopen jsonb not null default '[]';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'gezien') then
    alter table leden add column gezien jsonb not null default '[]';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'suggesties' and column_name = 'soort') then
    alter table suggesties add column soort text not null default 'overig';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'suggesties' and column_name = 'op_github') then
    alter table suggesties add column op_github boolean not null default false, add column afgehandeld timestamptz;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'suggesties' and column_name = 'spel') then
    alter table suggesties add column spel text;
  end if;
  -- Of je de einduitslag van een partij al zag. Wat langer dan twee dagen geleden afliep, geldt als gezien.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'partij_spelers' and column_name = 'gezien') then
    alter table partij_spelers add column gezien boolean not null default false;
    update partij_spelers s set gezien = true from partijen p where p.id = s.partij_id and (p.status <> 'klaar' or p.bijgewerkt < now() - interval '2 days');
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'partijen' and column_name = 'weigeraars') then
    alter table partijen add column weigeraars jsonb not null default '[]';
  end if;
  -- Wie er al was, heeft de kennismaking niet meer nodig. Nieuwe spelers beginnen met welkom = false.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'welkom') then
    alter table leden add column welkom boolean not null default true, add column thuiskamer int;
    alter table leden alter column welkom set default false;
  end if;
  -- Pauzes tellen niet mee in de tijd van een dagpuzzel.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'dagspellen' and column_name = 'pauze_ms') then
    alter table dagspellen add column pauze_ms bigint not null default 0, add column gepauzeerd timestamptz;
  end if;
  -- Computerspelers voor de demokamer van het testaccount van Google Play.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'leden' and column_name = 'bot') then
    alter table leden add column bot boolean not null default false;
  end if;
  -- Uitslagen van wie al een maand alleen speelt, tellen niet mee voor de reeks.
  if not exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'dagspellen' and column_name = 'solo') then
    alter table dagspellen add column solo boolean not null default false;
  end if;
  -- Eenmalig: wie er al was, komt in de eerste kamer, de Koninklijke Loge. Die telt alles mee wat er al gespeeld is.
  -- Bekers krijgen het nummer van hun kamer voor hun naam, dus ook wat al gezien was.
  if not exists (select 1 from instellingen where naam = 'kamers_ingericht') then
    if exists (select 1 from leden where bevestigd) then
      insert into kamers (naam, code, door, gestart)
        values ('Koninklijke Loge', translate(upper(substr(md5(random()::text), 1, 6)), '01', 'XY'), null, '2000-01-01')
        returning id into k;
      insert into kamerleden (kamer_id, lid_id, sinds, beheerder) select k, id, '2000-01-01', beheerder from leden where bevestigd and actief;
      update leden set gezien = coalesce((select jsonb_agg(k || ':' || x) from jsonb_array_elements_text(gezien) x), '[]'::jsonb);
    end if;
    insert into instellingen (naam, waarde) values ('kamers_ingericht', 'true');
  end if;
  -- Eenmalig (1 januari 2027): een nieuwe speler maakte per ongeluk een eigen kamer "Koninklijke loge" in plaats van mee te doen
  -- met de Koninklijke Loge. Wie daarin zit, komt in de Koninklijke Loge; de lege kamer verdwijnt. Alleen als er hoogstens één lid in zit.
  if not exists (select 1 from instellingen where naam = 'loge_samengevoegd') then
    select id into k from kamers where naam = 'Koninklijke Loge' order by id limit 1;
    if k is not null then
      for d in select x.id from kamers x where x.naam = 'Koninklijke loge' and x.id <> k and x.gemaakt >= '2027-01-01'
        and (select count(*) from kamerleden m where m.kamer_id = x.id and m.tot is null) <= 1 loop
        insert into kamerleden (kamer_id, lid_id, sinds, beheerder)
          select k, m.lid_id, m.sinds, false from kamerleden m where m.kamer_id = d and m.tot is null
            and not exists (select 1 from kamerleden y where y.kamer_id = k and y.lid_id = m.lid_id and y.tot is null);
        update leden set thuiskamer = k where thuiskamer = d;
        delete from kamers where id = d;
      end loop;
    end if;
    insert into instellingen (naam, waarde) values ('loge_samengevoegd', 'true');
  end if;
  -- Alleen als het nog niet aan staat, want alter table zet een slot op de hele tabel.
  for t in select c.relname from pg_class c where c.relnamespace = current_schema()::regnamespace and c.relkind = 'r' and not c.relrowsecurity
    and c.relname in ('leden','inlogcodes','sessies','puzzels','dagspellen','partijen','partij_spelers','suggesties','stemmen','instellingen','webpush','verstuurd','kamers','kamerleden','kamerpogingen','codepogingen','aanmeldingen','uitnodigpogingen','puzzelmeldingen')
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
`;

async function basis(): Promise<Pool> {
  if (!adres) throw new Error("Geen database ingesteld");
  if (!pool) pool = new Pool({ ...verbinding(adres), max: 5, idleTimeoutMillis: 10000 });
  if (!klaar) {
    // Het slot voorkomt dat twee serverinstanties tegelijk de tabellen aanmaken.
    klaar = (async () => {
      const c = await pool!.connect();
      try {
        await c.query("begin");
        await c.query("select pg_advisory_xact_lock(7734001)");
        await c.query(SCHEMA);
        await c.query("commit");
      } catch (e) {
        await c.query("rollback").catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    })().catch((e) => {
      klaar = null;
      throw e;
    });
  }
  await klaar;
  return pool;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sql<T = any>(tekst: string, waarden: unknown[] = []): Promise<T[]> {
  return (await (await basis()).query(tekst, waarden)).rows as T[];
}

export async function transactie<T>(werk: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await (await basis()).connect();
  try {
    await c.query("begin");
    const r = await werk(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}
