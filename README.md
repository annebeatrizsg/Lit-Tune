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
