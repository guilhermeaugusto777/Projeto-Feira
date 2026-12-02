# Banana Guedes

Catálogo digital e carrinho de compras da **Banana Guedes**, com escolha de variedade, tamanho/porção, ponto de maturação, validação obrigatória de CEP (via **ViaCEP** + **BrasilAPI** com cache) e número da casa, além de envio direto do pedido pronto para o WhatsApp oficial do feirante (`+55 11 98917-1953`).

## Funcionalidades implementadas

- **Identidade Banana Guedes:** visual leve e acolhedor de feira livre, responsivo para celulares, tablets e computadores.
- **Identificação obrigatória de CEP e Número da casa (sem login):**
  - Busca automática e paralela via **ViaCEP** e **BrasilAPI** (com cache local e fallback manual) para resposta rápida.
  - Campo obrigatório de **Número da casa** (e **Complemento** opcional) exibido logo após encontrar o CEP, tanto na página quanto no carrinho.
  - Permite corrigir/complementar rua, bairro, cidade e estado.
  - Bloqueio do envio para o WhatsApp até que CEP e número da casa sejam preenchidos.
- **Catálogo de bananas:**
  - **Banana Nanica:** Miúda `R$ 12,00` · Média `R$ 15,00` · Graúda `R$ 20,00` (por dúzia)
  - **Banana Prata:** Miúda `R$ 12,00` · Média `R$ 15,00` · Graúda `R$ 20,00` (por dúzia)
  - **Banana Maçã:** `R$ 20,00` a dúzia
  - **Banana da Terra:** `R$ 10,00` por 3 unidades
  - **Banana Ouro:** `R$ 15,00` a dúzia
- **Escolha do ponto de maturação:** **Firme**, **Esverdeada** e **Verde**, com identificação visual de cor e explicação clara.
- **Carrinho persistente (`localStorage`):**
  - Agrupamento por variedade + tamanho/porção + maturação.
  - Controle de quantidade (`+` / `−`), remoção de itens e limpeza do carrinho.
  - Cálculo automático e exato em centavos de cada subtotal e do total geral.
- **Integração direta com WhatsApp (`+55 11 98917-1953`):**
  - Sem chatbot, sem IA e sem envio automático: gera o link `https://wa.me/5511989171953?text=...` com o pedido completo e o endereço do cliente para conferência e envio manual.

## Estrutura do projeto

```text
Projeto-Feira/
├── .nojekyll                         # Deploy estático direto (GitHub Pages)
├── index.html                        # Página principal Banana Guedes
├── css/
│   └── styles.css                    # Estilos responsivos e acessíveis
├── js/
│   ├── catalog.js                    # Preços, variedades, maturações e telefone oficial
│   ├── cep.js                        # Validação, máscara, cache, corrida ViaCEP/BrasilAPI e número
│   ├── cart.js                       # Store do carrinho, cálculos e mensagem WhatsApp
│   └── app.js                        # Controlador da interface
├── assets/
│   ├── favicon.svg                   # Ícone da loja
│   └── images/                       # Fotos otimizadas (800x446) das 5 variedades
├── docs/
│   ├── especificacao-banana-guedes.md
│   └── diagnostico-e-arquitetura.md
└── tests/
    └── banana-guedes.test.js         # Testes unitários, integração e carga (Node.js)
```

## Como atualizar preços ou telefone no futuro

Edite o arquivo [js/catalog.js](js/catalog.js):
- **WhatsApp:** altere `STORE_CONFIG.whatsappPhone` (somente dígitos com DDI e DDD) e `STORE_CONFIG.whatsappDisplay`.
- **Preços:** altere `priceCents` em `SIZES` (Nanica/Prata) ou no item correspondente dentro de `VARIETIES`.

## Como rodar os testes

Com **Node.js** instalado:

```bash
node --test tests/banana-guedes.test.js
```
