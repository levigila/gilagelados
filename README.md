# Gila Gelados

Site de catálogo e pedidos da Gila Gelados. O projeto parte do HTML de referência e permite que clientes montem uma sacola, escolham entrega ou retirada e enviem o resumo do pedido pelo WhatsApp.

Ao montar o freezer, role a página para escolher produtos e volte para cima para visualizar o freezer e suas opções.

## Requisitos

- Node.js 20 ou superior
- npm

## Desenvolvimento

```bash
npm install
npm run dev
```

O Vite informa no terminal o endereço local para abrir no navegador.

## Build e pré-visualização

```bash
npm run build
npm run preview
```

O site pronto para publicação é gerado na pasta `dist/`. Essa pasta é criada pelo build e não deve ser editada manualmente.

## Projeto

- `index.html`: página, metadados e catálogo/interações originais do protótipo.
- `package.json`: dependências e comandos de desenvolvimento.
- `dist/`: saída gerada para publicação.

O catálogo, os preços e o número de WhatsApp estão definidos no código atual da página. Confirme esses dados com a Gila Gelados antes de publicar alterações. A finalização do pedido abre uma conversa do WhatsApp com o resumo; o site não processa pagamentos.
