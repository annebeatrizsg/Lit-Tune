# LitTune em React

O projeto usa React e Vite para iniciar o LitTune. As páginas e os arquivos
originais de estilo e comportamento ficam em `public/legacy`; o React carrega
a página correspondente conforme a URL, mantendo os endereços `.html`
existentes.

## Executar localmente

```sh
npm install
npm run dev
```

Para validar a versão de produção:

```sh
npm run build
npm run preview
```

## Publicar na Vercel

Importe o repositório no painel da Vercel, mantendo a raiz do projeto como
diretório raiz. A configuração detectada pelo Vite usa:

- Comando de build: `npm run build`
- Diretório de saída: `dist`

O arquivo `vercel.json` encaminha as rotas `.html` da aplicação para o shell
React, preservando os arquivos estáticos em `public/legacy`.

Também é possível publicar pela CLI, executando na pasta deste projeto:

```sh
npx vercel
npx vercel --prod
```

## Configurar autenticação e banco de dados

O cadastro, login e recuperação de senha usam Supabase Auth. O perfil e os dados
da conta são sincronizados pelo Supabase; publicações, curtidas e comentários
da Comunidade são compartilhados entre usuários autenticados.

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No SQL Editor do projeto, execute o conteúdo atualizado de [`supabase/schema.sql`](./supabase/schema.sql). Ele cria as tabelas, políticas de acesso e a migração dos dados locais.
3. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com a URL e a chave pública (publishable/anon) do projeto.
4. Configure essas mesmas variáveis em **Vercel → Project Settings → Environment Variables** e faça um novo deploy.
5. Em **Authentication → URL Configuration** no Supabase, defina `https://lit-tune.vercel.app` como Site URL e adicione `https://lit-tune.vercel.app/login.html` às Redirect URLs. Para desenvolvimento local, adicione também `http://localhost:5173/login.html` às Redirect URLs.

Não use a chave `service_role` no frontend ou na Vercel. As variáveis `VITE_*` são incluídas no código enviado ao navegador; somente a chave pública do Supabase deve ser usada. O Row Level Security limita os dados pessoais à própria conta. Na primeira entrada após a atualização do esquema, dados locais associados à conta atual são importados automaticamente; dados associados a outra conta não são misturados.
