-- Rodar uma vez no SQL Editor do Supabase do ZapFunnel.
-- Hoje cada pessoa pode alterar a própria linha em profiles, inclusive o plano e o fim do teste.
-- Depois disto ela só lê; as mudanças passam pela API, que confere o que pode ser gravado.
drop policy if exists "own profile" on public.profiles;
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (auth.uid() = id);
