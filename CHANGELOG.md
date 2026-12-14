# Changelog

## Diferenciação visual — 2026-12-13

- Landing em campo violeta-magenta com pilha interativa de folhas fiscais (autorizada/cancelada/aguardando), carimbo de protocolo rotacionado e impostos somados na margem; fonte Lexend.
- App com topbar violeta, ação rosa e carimbos de status na identidade declarada; capturas regeneradas e `projeto.json` criado.

## 1.0.0 — 2026-12-12

- Importação de XML NF-e em lote (nfeProc, NFe e procEventoNFe), com validação da chave de acesso, duplicidade por chave e recusa de XML com entidades externas.
- Folha fiscal DANFE-like com código de barras Code128, carimbo de protocolo, itens, impostos, duplicatas, transporte e eventos.
- Busca, filtros por status/período, ordenação, relatório de impostos por período e CFOP, exportação CSV/JSON de notas e itens, impressão própria.
- Conta, empresa com logo, planos com limite mensal, checkout Mercado Pago/Stripe em 1–12x ou parcial, webhooks assinados, recuperação de senha por SMTP.
- Interface em português, inglês e espanhol.
