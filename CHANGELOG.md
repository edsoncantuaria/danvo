# Changelog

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
