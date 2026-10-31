# Maria Fitness

Sistema pessoal de controle de treinos — React (Vite) + CSS puro + Supabase.

## Páginas

| Rota | O que faz |
|---|---|
| `/login` | Entrar com CPF e senha |
| `/esqueci-senha` · `/redefinir-senha` | Recuperar senha pelo e-mail cadastrado |
| `/` | Início: treino de hoje, progresso da semana, sequência, atalhos |
| `/semana` | Treino da semana: marcar séries/exercícios/treino, anotar carga usada, cronômetro de descanso, histórico de semanas anteriores |
| `/treinos` | Montar o treino de cada dia (segunda a sábado) |
| `/exercicios` | Cadastro de exercícios (nome, categoria, vídeo por link ou upload) e categorias personalizadas |
| `/evolucao` | Gráficos de carga por exercício e de peso/medidas |
| `/midia` | Fotos e vídeos privados por data, link temporário para compartilhar, comparação antes/depois |
| `/perfil` | Dados pessoais, foto, e-mail, troca de senha |
| `/usuarios` | (admin) Adicionar outras pessoas |

## Configuração

### 1. Criar o projeto no Supabase
1. Crie um projeto em <https://supabase.com>.
2. Abra **SQL Editor**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Authentication → Sign In / Providers → Email**:
   - deixe **Email** ativado;
   - desative **Confirm email** se quiser que pessoas adicionadas entrem na hora (se deixar ativado, elas precisam confirmar o e-mail antes do primeiro login).
4. Em **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` (depois troque pela URL da Vercel);
   - **Redirect URLs**: adicione `http://localhost:5173/**` e `https://SEU-SITE.vercel.app/**`.

### 2. Criar o seu usuário (admin)
1. **Authentication → Users → Add user → Create new user**: informe seu e-mail e senha e marque **Auto Confirm User**.
2. No **SQL Editor**, rode (trocando os dados):
   ```sql
   update public.profiles
   set nome = 'Seu Nome', cpf = '12345678900', is_admin = true
   where email = 'seu@email.com';
   ```
   O CPF vai só com números.

### 3. Rodar localmente
```bash
cp .env.example .env      # preencha com Project URL e anon key (Project Settings → API)
npm install
npm run dev
```
Abra <http://localhost:5173>.

### 4. Publicar na Vercel
1. Suba a pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project**, importe o repositório (ela detecta o Vite sozinha).
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Depois do deploy, atualize **Site URL** e **Redirect URLs** no Supabase com a URL da Vercel.

### 5. Instalar no celular
Abra o site no celular → menu do navegador → **Adicionar à tela inicial**.

## Observações
- **Login por CPF**: o Supabase autentica por e-mail; o app busca o e-mail ligado ao CPF (função `email_por_cpf`) e faz o login.
- **Armazenamento**: o plano grátis tem 1 GB. Fotos são comprimidas antes do envio; vídeos têm limite de 50 MB cada.
- **Histórico**: cada dia de treino vira uma "sessão" com uma cópia do plano. Mudar o plano atualiza os exercícios ainda não feitos da semana atual; semanas anteriores ficam como foram registradas.
- **Cadastro aberto**: a função de cadastro do Supabase fica disponível para quem tem a anon key. Para um uso pessoal isso é aceitável; se quiser bloquear de vez, dá para mover o cadastro para uma Edge Function.
