# Changelog

## Não lançado — 2026-12-31

- Nova identidade: azul-petróleo sobre papel frio, EB Garamond, Figtree e Space Mono, ícones MingCute (sai `lucide-vue-next`).
- Landing em uma coluna com a chave de acesso de exemplo em blocos rotulados e entrada em sequência.
- Barra superior no lugar do menu lateral; planos e conta no menu do avatar; gaveta no celular; tabelas viram cartões.
- Inglês como idioma padrão; erros da API, eventos, pagamento e frete traduzidos nos três idiomas.
- Planos: cancelar pedido, baixar recibo e aviso de pagamento de teste antes do checkout.

## 2.0.0 — 2026-12-21

- Renovação completa: produto renomeado de Kevlo para Danvo (`kevlo.com.br` ocupado), nova identidade borgonha com Schibsted Grotesk e JetBrains Mono, ícone `ScanBarcode` (lucide) e landing nova.
- Chave de acesso decodificada campo a campo com conferência do dígito verificador (módulo 11) na folha.
- Menu lateral recolhível com tooltip próprio e estado persistido; lista em tabela e folha em gaveta; dropzone de XML; filtros por status, emitente e período com chips.
- Arquivar nota com desfazer; reimportar uma nota arquivada a restaura; XML original e backup JSON com XML; relatório por emitente.
- Controles próprios (combobox, calendário, modal, toast, menu, abas, tooltip) e zero diálogo nativo; morphicons removido.
- Cookie de sessão `Secure` em https, evento `nfe.imported` assinado por webhook opcional, validação de CNPJ da empresa.
- Servidor dividido em `session`, `auth`, `billing` e `app`.

## 1.0.0 — 2026-12-12

- Importação de XML NF-e em lote (nfeProc, NFe e procEventoNFe), validação da chave, duplicidade por chave e recusa de XML com entidades externas.
- Folha fiscal com código de barras Code128, itens, impostos, duplicatas, transporte e eventos; busca, filtros, relatório, exportação CSV/JSON.
- Conta, empresa com logo, planos com limite mensal, checkout Mercado Pago/Stripe, recuperação de senha por SMTP; pt-BR, EN e ES.
