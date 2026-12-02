# Especificação Oficial do Projeto — Banana Guedes

**Nome oficial do projeto:** Banana Guedes  
**WhatsApp oficial para pedidos:** `+55 11 98917-1953` (`5511989171953`)

---

## 1. Objetivo principal do projeto

Desenvolver um site simples, moderno, bonito e fácil de utilizar, no qual os clientes possam visualizar os tipos de bananas disponíveis, escolher suas preferências, adicionar produtos ao carrinho e realizar o pedido diretamente pelo WhatsApp do feirante.

- Facilitar a compra para o cliente e organizar o recebimento dos pedidos para o vendedor.
- **Importante:** não utilizar chatbot, atendimento automatizado ou sistema de conversa com inteligência artificial. Comunicação direta entre cliente e feirante pelo WhatsApp.

---

## 2. Funcionamento do carrinho e integração com WhatsApp

- Quando o cliente escolher as bananas e adicioná-las ao carrinho, o site calcula automaticamente o valor de cada produto e o valor total da compra.
- Ao finalizar o pedido, existe um botão para abrir diretamente uma conversa com o WhatsApp do feirante: **`+55 11 98917-1953`**.
- A integração direciona os pedidos exclusivamente para esse número através de link direto `https://wa.me/5511989171953?text=...` devidamente codificado.
- O cliente não precisa escrever o pedido manualmente: basta clicar no botão, conferir a mensagem preenchida no WhatsApp e tocar em enviar.

### Informações obrigatórias na mensagem

- Nome da banana.
- Variedade da banana (`Nanica` ou `Prata`).
- Classificação por tamanho (`Miúda`, `Média` ou `Graúda`).
- Preferência de maturação e coloração (`Firme`, `Esverdeada` ou `Verde`).
- Quantidade comprada, sempre considerando a venda por **dúzia**.
- Preço de cada dúzia.
- Subtotal de cada produto.
- Valor total do pedido.
- CEP informado pelo cliente.
- Localização correspondente ao CEP (rua/logradouro quando disponível, bairro, cidade e estado).

### Exemplo de estrutura da mensagem

```text
Olá! Tudo bem? Gostaria de fazer um pedido na Banana Guedes:

*Meu pedido:*

1. Banana Nanica
   - Variedade: Nanica
   - Tamanho: Média
   - Maturação: Firme
   - Quantidade: 2 dúzias
   - Valor por dúzia: R$ 15,00
   - Subtotal: R$ 30,00

2. Banana Prata
   - Variedade: Prata
   - Tamanho: Graúda
   - Maturação: Esverdeada
   - Quantidade: 1 dúzia
   - Valor por dúzia: R$ 20,00
   - Subtotal: R$ 20,00

*Total dos produtos: R$ 50,00*

*Informações de localização:*
- CEP: 00000-000
- Bairro: Exemplo
- Cidade: São Paulo
- Estado: SP

Aguardo a confirmação do pedido. Muito obrigado!
```

---

## 3. Identificação obrigatória do CEP do cliente

- Sem sistema de login, cadastro ou senha.
- Assim que o cliente entra na página, existe uma opção clara para informar seu CEP.
- **O preenchimento e validação do CEP são obrigatórios** para finalizar o pedido e abrir a conversa no WhatsApp.
- O cliente pode navegar, conhecer os produtos e montar o carrinho livremente, mas precisa informar e validar o CEP antes de acessar o WhatsApp.
- Consulta automática via API **ViaCEP** para preencher:
  - CEP
  - Rua ou logradouro (quando disponível)
  - Bairro
  - Cidade
  - Estado
- Após a consulta, o cliente pode visualizar a localização e corrigir ou complementar os dados, caso necessário.
- Caso o CEP seja inválido ou não encontrado, exibir mensagem clara, educada e intuitiva permitindo tentar novamente.

---

## 4. Organização dos produtos e variedades de bananas

Preços referentes sempre a **uma dúzia de bananas** (e não unidade individual ou kg):

### Banana Nanica
- **Miúda:** R$ 12,00 por dúzia
- **Média:** R$ 15,00 por dúzia
- **Graúda:** R$ 20,00 por dúzia

### Banana Prata
- **Miúda:** R$ 12,00 por dúzia
- **Média:** R$ 15,00 por dúzia
- **Graúda:** R$ 20,00 por dúzia

### Variedades de preço e quantidade fixos
- **Banana Maçã:** R$ 20,00 a dúzia
- **Banana da Terra:** R$ 10,00 por 3 unidades
- **Banana Ouro:** R$ 15,00 a dúzia

### Endereço e Número da Casa
- Após a validação do CEP (ViaCEP / BrasilAPI), o cliente informa obrigatoriamente o **número da casa** (e opcionalmente o **complemento**) antes de enviar o pedido para o WhatsApp.

Estrutura de preços centralizada para facilitar atualizações futuras.

---

## 5. Escolha do ponto de maturação

Disponível em cada produto:

- **Firme:** Banana madura, mas ainda firme. Ideal para quem deseja que as bananas durem durante a semana.
- **Esverdeada:** Banana ainda verde, começando a amarelar. Ideal para quem prefere consumir as bananas gradualmente.
- **Verde:** Banana verde. Indicada para quem pretende começar a consumir após aproximadamente quatro dias.

---

## 6. Funcionamento do carrinho

O cliente consegue:
- Adicionar bananas ao carrinho escolhendo variedade, tamanho, ponto de maturação e quantidade de dúzias.
- Aumentar ou diminuir a quantidade.
- Remover produtos (e limpar o carrinho).
- Visualizar preço por dúzia, subtotal de cada item e valor total da compra.

Fórmulas:
- `Subtotal do produto = preço da dúzia × quantidade de dúzias`
- `Total do pedido = soma dos subtotais de todos os produtos`

---

## 7. Experiência visual e regras fundamentais

1. Não criar sistema de login ou cadastro de clientes.
2. Não implementar chatbot.
3. Não criar atendimento automatizado.
4. Não enviar mensagens automaticamente sem a ação do cliente.
5. O WhatsApp abre diretamente na conversa com `+55 11 98917-1953`.
6. A mensagem contém todos os produtos, quantidades, preços e informações de localização.
7. Os preços são calculados corretamente por dúzia.
8. Não inventar preços, taxas de entrega ou informações comerciais que não estejam na documentação.
9. O CEP é obrigatório e validado antes de abrir o WhatsApp.
10. O carrinho mantém os produtos selecionados enquanto o cliente navega pelo site (`localStorage`).
11. O nome do projeto é **Banana Guedes**.
12. Linguagem sempre educada, intuitiva e fácil de compreender, com foco em uso rápido no celular e no computador.
