-- ============================================================
--  IronmonFR — alerte Discord à chaque nouvelle fiche
--  À coller dans Supabase : SQL Editor → New query → Run.
--
--  L'adresse du webhook Discord est SECRÈTE : ne jamais l'écrire
--  ici ni dans le site. Elle se range dans Supabase → Vault,
--  sous le nom « discord_webhook ».
--  Sans ce secret, ou si Discord ne répond pas, la fiche est
--  quand même enregistrée.
-- ============================================================

create extension if not exists pg_net;

create or replace function public.alerte_discord()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  adresse text;
begin
  select decrypted_secret into adresse from vault.decrypted_secrets where name = 'discord_webhook';
  if adresse is not null then
    perform net.http_post(
      url := adresse,
      body := jsonb_build_object(
        'content', '🏆 Nouvelle victoire à vérifier : `' || replace(new.pseudo, '`', '') || '` (' || initcap(new.mode) || ', `' || replace(new.version, '`', '') || '`)' || chr(10) || 'https://ironmonfr.com/admin.html',
        'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb)
      )
    );
  end if;
  return new;
exception when others then
  return new;
end;
$$;

revoke execute on function public.alerte_discord() from public, anon, authenticated;

drop trigger if exists alerte_discord on public.victories;
create trigger alerte_discord
  after insert on public.victories
  for each row
  when (new.status = 'pending')
  execute function public.alerte_discord();
