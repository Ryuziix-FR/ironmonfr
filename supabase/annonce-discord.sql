-- ============================================================
--  IronmonFR — annonce Discord quand une fiche est publiée
--  À coller dans Supabase : SQL Editor → New query → Run.
--  À passer après alerte-discord.sql (qui active pg_net).
--
--  L'adresse du webhook est SECRÈTE : elle se range dans
--  Supabase → Vault, sous le nom « discord_annonces ».
--  Une fiche n'est annoncée qu'une seule fois (annonce_le).
--  Si Discord ne répond pas, la fiche est quand même publiée.
-- ============================================================

alter table public.victories add column if not exists annonce_le timestamptz;

create or replace function public.annonce_discord()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  adresse text;
begin
  select decrypted_secret into adresse from vault.decrypted_secrets where name = 'discord_annonces';
  if adresse is not null then
    perform net.http_post(
      url := adresse,
      body := jsonb_build_object(
        'content', '🏆 **Nouvelle légende au panthéon !**' || chr(10)
          || '`' || replace(new.pseudo, '`', '') || '` a vaincu l''IronMon **' || initcap(new.mode) || '** sur `' || replace(new.version, '`', '') || '`'
          || coalesce(' avec `' || left(replace(new.pokemon->>'species', '`', ''), 40) || '`', '')
          || coalesce(' (niv. ' || substring(new.pokemon->>'level' from '^[0-9]{1,3}') || ')', '')
          || case when new.attempts > 1 then ', en ' || new.attempts || ' tentatives' else '' end || '.' || chr(10)
          || '▶️ La vidéo : ' || substring(new.proof_url from '^[^[:space:]]+') || chr(10)
          || '👉 https://ironmonfr.com/pantheon.html',
        'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb)
      )
    );
    new.annonce_le := now();
  end if;
  return new;
exception when others then
  return new;
end;
$$;

revoke execute on function public.annonce_discord() from public, anon, authenticated;

create or replace trigger annonce_discord
  before update on public.victories
  for each row
  when (new.status = 'approved' and old.status <> 'approved' and old.annonce_le is null)
  execute function public.annonce_discord();
