-- =========================================================
-- Maria Fitness — schema do banco (rodar no SQL Editor do Supabase)
-- =========================================================

-- ---------- PERFIS ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  cpf text unique,
  email text,
  foto_url text,
  data_nascimento date,
  altura_cm numeric(5,1),
  objetivo text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é criado no Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, cpf, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', ''),
    nullif(new.raw_user_meta_data->>'cpf', ''),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantém profiles.email igual ao e-mail do Auth (quando a pessoa troca o e-mail)
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Login por CPF: devolve o e-mail ligado ao CPF (só números)
create or replace function public.email_por_cpf(p_cpf text)
returns text language sql stable security definer set search_path = public as $$
  select email from public.profiles where cpf = regexp_replace(p_cpf, '\D', '', 'g') limit 1;
$$;

grant execute on function public.email_por_cpf(text) to anon, authenticated;

-- Impede que um usuário comum se torne admin pelo próprio perfil
create or replace function public.protect_admin_flag()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_admin is distinct from old.is_admin and not public.is_admin() then
    new.is_admin := old.is_admin;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_admin
  before update on public.profiles
  for each row execute function public.protect_admin_flag();

alter table public.profiles enable row level security;

create policy "perfil: ler o próprio ou admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "perfil: editar o próprio" on public.profiles
  for update using (id = auth.uid());

-- ---------- MEDIDAS (peso e medidas ao longo do tempo) ----------
create table public.medidas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null default current_date,
  peso numeric(5,1),
  cintura numeric(5,1),
  quadril numeric(5,1),
  braco numeric(5,1),
  coxa numeric(5,1),
  created_at timestamptz not null default now()
);

-- ---------- CATEGORIAS ----------
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  created_at timestamptz not null default now(),
  unique (user_id, nome)
);

-- ---------- EXERCÍCIOS ----------
create table public.exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  categoria_id uuid references public.categorias(id) on delete set null,
  video_url text,        -- link (YouTube, Instagram, etc.)
  video_path text,       -- arquivo enviado (bucket "exercicios")
  created_at timestamptz not null default now()
);

-- ---------- TREINOS (um por dia da semana: 1 = segunda ... 6 = sábado) ----------
create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 1 and 6),
  nome text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dia_semana)
);

create table public.treino_exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  treino_id uuid not null references public.treinos(id) on delete cascade,
  exercicio_id uuid not null references public.exercicios(id) on delete cascade,
  ordem int not null default 0,
  series int,
  repeticoes text,          -- texto para aceitar "8-12", "até a falha" etc.
  carga numeric(6,2),
  descanso_seg int,
  observacao text,
  created_at timestamptz not null default now()
);

-- ---------- HISTÓRICO: sessões da semana ----------
create table public.sessoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semana_inicio date not null,      -- segunda-feira da semana
  dia_semana smallint not null check (dia_semana between 1 and 6),
  data date not null,
  nome_treino text not null,
  concluido boolean not null default false,
  concluido_em timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, semana_inicio, dia_semana)
);

create table public.sessao_exercicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sessao_id uuid not null references public.sessoes(id) on delete cascade,
  treino_exercicio_id uuid references public.treino_exercicios(id) on delete set null,
  exercicio_id uuid references public.exercicios(id) on delete set null,
  nome text not null,
  ordem int not null default 0,
  series int,
  repeticoes text,
  carga_planejada numeric(6,2),
  carga_usada numeric(6,2),
  descanso_seg int,
  observacao text,
  series_feitas int not null default 0,
  concluido boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- MÍDIA ----------
create table public.midias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('foto', 'video')),
  path text not null,
  data date not null default current_date,
  legenda text,
  created_at timestamptz not null default now()
);

-- ---------- RLS: cada pessoa só vê e mexe nos próprios dados ----------
do $$
declare t text;
begin
  foreach t in array array['medidas','categorias','exercicios','treinos','treino_exercicios','sessoes','sessao_exercicios','midias']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create index on public.exercicios (user_id);
create index on public.treino_exercicios (treino_id);
create index on public.sessoes (user_id, semana_inicio);
create index on public.sessao_exercicios (sessao_id);
create index on public.sessao_exercicios (exercicio_id);
create index on public.midias (user_id, data desc);
create index on public.medidas (user_id, data);

-- ---------- STORAGE ----------
-- avatars: público (só a foto de perfil). midia e exercicios: privados (link temporário para compartilhar).
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('avatars', 'avatars', true, 5242880),
  ('midia', 'midia', false, 52428800),
  ('exercicios', 'exercicios', false, 52428800)
on conflict (id) do nothing;

-- Arquivos ficam em <user_id>/arquivo; cada pessoa só mexe na própria pasta
create policy "storage: ler própria pasta" on storage.objects
  for select using (bucket_id in ('avatars','midia','exercicios') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: enviar na própria pasta" on storage.objects
  for insert with check (bucket_id in ('avatars','midia','exercicios') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: alterar própria pasta" on storage.objects
  for update using (bucket_id in ('avatars','midia','exercicios') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: apagar própria pasta" on storage.objects
  for delete using (bucket_id in ('avatars','midia','exercicios') and (storage.foldername(name))[1] = auth.uid()::text);
