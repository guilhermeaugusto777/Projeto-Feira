# Diagnóstico do Projeto Original e Nova Arquitetura — Banana Guedes

## 1. Diagnóstico do `index.html` Original (commit `30f8d65`)

Na análise inicial do arquivo `index.html` (96 linhas, único arquivo versionado originalmente sob o nome provisório *Bananas da Feira*), foram identificados os seguintes pontos:

### Pontos positivos a preservar
- Identidade visual acolhedora de feira livre: paleta verde (`#27613d`, `#1e4c32`), creme (`#fffaf0`) e amarelo (`#f8c845`).
- Tipografia harmoniosa (`Playfair Display` nos títulos + `DM Sans` no corpo).
- Interface leve em HTML, CSS e JavaScript puros, sem dependências pesadas ou frameworks que dificultem manutenção.
- Padrão de gaveta lateral (*drawer*) para o carrinho de compras.

### Problemas e lacunas encontrados
1. **Identidade desatualizada:** usava o nome provisório *Bananas da Feira* em vez de **Banana Guedes**.
2. **Números de WhatsApp inconsistentes e incorretos:** o link da barra superior apontava para `5511976461421` enquanto o botão de checkout usava o placeholder `5511999999999` — nenhum deles era o número oficial `+55 11 98917-1953`.
3. **Catálogo incompatível com o negócio:** exibia 4 variedades (`Prata`, `Nanica`, `Maçã`, `da Terra`) vendidas por `kg`, sem seleção de tamanho (`Miúda`, `Média`, `Graúda`), sem escolha de ponto de maturação (`Firme`, `Esverdeada`, `Verde`) e com preços antigos diferentes da tabela por dúzia (`R$ 12,00`, `R$ 15,00`, `R$ 20,00`).
4. **Ausência de identificação e validação de CEP:** não havia campo para CEP, integração com ViaCEP, edição de endereço nem bloqueio antes do envio ao WhatsApp.
5. **Problemas técnicos no carrinho e segurança:**
   - Cálculos em ponto flutuante (`price * qty` em reais em vez de centavos inteiros).
   - Montagem de HTML via `innerHTML` com `onclick="removeItem('...')"`, vulnerável a injeção caso o catálogo receba caracteres especiais.
   - Codificação manual parcial com `'%0A'` sem `encodeURIComponent` completo na mensagem do WhatsApp.
   - Sem persistência em `localStorage` (recarregar a página zerava o carrinho).
   - Sem controle de incrementar/diminuir quantidade dentro do carrinho.
6. **Acessibilidade e responsividade mobile:**
   - Botão WhatsApp no mobile usava `font-size: 0` com símbolo `◉`, prejudicando leitores de tela e clareza visual.
   - Gaveta do carrinho sem `role="dialog"`, `aria-modal`, backdrop clicável ou fechamento via tecla `Escape`.
   - Apenas emojis em vez de fotografias ilustrativas das bananas.

---

## 2. Nova Arquitetura Modular

Para manter simplicidade de hospedagem (funciona tanto em `file://` quanto em servidor HTTP estático ou GitHub Pages) e permitir testes automatizados com Node.js sem bundler obrigatório, o projeto foi organizado nos seguintes arquivos:

| Arquivo | Responsabilidade |
| :--- | :--- |
| `index.html` | Estrutura semântica da página **Banana Guedes** (barra superior, navegação, hero, seção obrigatória de CEP, vitrine por dúzia, guia rápido de maturação, aviso direto e drawer do carrinho). |
| `css/styles.css` | Design system responsivo (desktop, tablet e celular), indicadores visuais de maturação, estados de foco acessíveis e suporte a `prefers-reduced-motion`. |
| `js/catalog.js` | Configuração central da loja (`Banana Guedes`, WhatsApp `5511989171953`), catálogo de variedades (`Nanica` e `Prata`), tamanhos com preços em centavos por dúzia e opções de maturação. |
| `js/cep.js` | Sanitização/formatação de CEP, integração com a API **ViaCEP** (`https://viacep.com.br/ws/{cep}/json/`) com timeout e tratamento amigável de erros, e persistência/edição da localização. |
| `js/cart.js` | Store do carrinho por chave composta `(variedade + tamanho + maturação)`, cálculos exatos em centavos, persistência em `localStorage` e construtor da mensagem/URL do WhatsApp (com trava de CEP obrigatório). |
| `js/app.js` | Controlador da interface DOM sem `innerHTML`, sincronização entre página, drawer do carrinho, ViaCEP e múltiplos separadores/abas. |
| `assets/images/` | Fotografias ilustrativas otimizadas (800×446) das 5 variedades (`banana-nanica.jpg`, `banana-prata.jpg`, `banana-maca.jpg`, `banana-da-terra.jpg` e `banana-ouro.jpg`). |
| `tests/banana-guedes.test.js` | Suíte de testes automatizados (`node:test`) cobrindo catálogo, carrinho, CEP/ViaCEP, trava de CEP e montagem da mensagem do WhatsApp. |

### Decisões Técnicas Relevantes
- **Módulos UMD/IIFE:** os arquivos em `js/` funcionam diretamente via `<script defer>` em navegadores (inclusive abrindo `index.html` via `file://`, sem erros de CORS de ES Modules) e também via `require()` nos testes em Node.js.
- **Preços em centavos:** todos os valores monetários são armazenados e somados como inteiros (`1200`, `1500`, `2000`), evitando imprecisões como `0.1 + 0.2`.
- **Segurança no DOM:** todos os nós dinâmicos são criados com `document.createElement` e `textContent`, eliminando `innerHTML` e handlers inline.
