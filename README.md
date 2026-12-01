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

## Dados

### Funcionalidade demonstrada: preferência de tema

O LitTune guarda a preferência de tema claro/escuro pelo **Caminho B**, no
Supabase, na tabela `user_data`, com a chave `tema` associada ao ID da conta.
Ao abrir o projeto, a aplicação busca essa preferência pela API e carrega a
tela com o tema salvo. A alteração é enviada ao banco e continua disponível
depois de atualizar a página, fechar o navegador ou entrar na mesma conta em
outro dispositivo. O `localStorage` é usado como cache para compatibilidade
com as páginas existentes, não como armazenamento definitivo.

O tema não é dado sensível. Senhas e a chave privada `service_role` não são
gravadas no navegador; a sessão de autenticação é gerenciada pelo SDK do
Supabase. O botão de tema atualiza seu `aria-label` entre “Ativar modo claro” e
“Ativar modo escuro” para comunicar a ação ao leitor de tela.

O progresso de leitura também é sincronizado na tabela `user_data`, com chaves
por história. Quando o Supabase confirma a gravação, a aplicação mostra e
anuncia “Progresso de leitura sincronizado com sua conta” por uma região
`aria-live`; se houver falha, o aviso de erro existente é exibido em vez de
indicar sucesso.

Na UC8, poderíamos substituir a tabela genérica `user_data` por uma tabela
relacional específica, como `user_preferences`, com uma coluna `theme`
restringida a `claro` ou `escuro`, chave estrangeira para a conta e políticas
RLS próprias. Assim, o banco validaria o formato da preferência diretamente.
