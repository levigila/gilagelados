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

## Catálogo da ÁVIA

Configure a URL base pública da API e o slug da loja em `.env` (copie `.env.example`):

```env
VITE_AVIA_API_BASE_URL=https://aviagestao.com.br
VITE_AVIA_STORE_SLUG=gilagelados
```

O site consulta `GET {VITE_AVIA_API_BASE_URL}/api/publico/{slug}/catalogo` e espera um array JSON de produtos com `id`, `nome`, `descricao`, `preco_venda`, `categoria`, `marca`, `modelo`, `unidade_medida`, `foto_principal` e `quantidade`. O array pode estar vazio. Respostas inválidas e falhas de rede são apresentadas sem substituir o catálogo por produtos locais. Como a chamada é feita pelo navegador, a API precisa permitir CORS para a origem publicada. Essas variáveis entram no bundle público durante o build; não coloque tokens ou chaves nelas.

O slug `gilagelados` é o mesmo usado em `agendar/gilagelados`. A API de catálogo depende da publicação das alterações de marketplace na ÁVIA; a rota de agendamento não substitui esse endpoint.

### Publicação no Render

O [render.yaml](./render.yaml) configura o projeto como site estático: `npm ci && npm run build`, publicando `dist/`. O Blueprint define a URL base e o slug públicos da loja para o build.

### Cadastro de pedidos

O botão de finalização está isolado em `registerOrderWithAvia`. Ele ainda não envia requisição e bloqueia a abertura do WhatsApp para não simular um cadastro que não ocorreu. Para concluir, falta definir com a ÁVIA o endpoint e o contrato de criação: autenticação (se necessária), identificação do cliente, formato de itens com ID ÁVIA e quantidades, entrega/retirada, campos de endereço, retorno da taxa de entrega e formato de resposta/erros. A taxa é definida manualmente pela loja no painel da ÁVIA. O servidor da ÁVIA deve ser a autoridade para preço, estoque e taxa; o resumo mostrado pelo site é apenas uma prévia do catálogo.

## Projeto

- `index.html`: página, estilos, catálogo dinâmico da ÁVIA e fluxos de sacola/freezer/checkout.
- `package.json`: dependências e comandos de desenvolvimento.
- `render.yaml`: configuração do site estático no Render.
- `.env.example`: nomes das variáveis públicas necessárias para o catálogo da ÁVIA.
- `dist/`: saída gerada para publicação.

O catálogo, os preços e o estoque vêm da API pública da ÁVIA. A finalização no WhatsApp permanece bloqueada até a integração de criação do pedido ser definida e implementada; o site não processa pagamentos.
