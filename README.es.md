# Danvo

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

XML de NF-e brasileña abierto como hoja verificada. Importe el lote del mes y cada factura muestra la clave de acceso de 44 dígitos decodificada campo a campo (estado, año/mes, CNPJ del emisor, modelo, serie, número, tipo de emisión, código, dígito verificador), con el dígito verificador (módulo 11) comprobado, el código de barras, ítems con NCM/CFOP, impuestos, cuotas, transporte y eventos. Búsqueda, filtros, informe de impuestos por emisor, estado y CFOP y exportación CSV/JSON para el contador.

![Landing de Danvo](docs/assets/landing-inicial-1440.png)
![Lista de facturas](docs/assets/sistema-1440.png)
![Hoja de la factura](docs/assets/folha-1440.png)
![Informe del período](docs/assets/relatorio-1440.png)
![Hoja en el móvil](docs/assets/folha-390.png)

## Qué hace

- Importación por lote (hasta 50 archivos de 5 MB) de `nfeProc`, `NFe` suelta y `procEventoNFe` (cancelación, carta de corrección). Un archivo malo vuelve con el motivo y el resto del lote entra. La duplicada por clave se avisa; el XML con entidades externas se rechaza.
- Dígito verificador (módulo 11) comprobado al importar y en la hoja. Una cancelación que llega antes de la factura se vincula cuando la factura se importa.
- Lista con búsqueda, filtros (estado, emisor, período) en chips removibles, hoja en cajón con anterior/siguiente, descarga del XML original e impresión propia.
- Archivar factura con deshacer. Importar de nuevo una factura archivada la restaura.
- Informe de impuestos del filtro actual (ICMS, IPI, PIS, COFINS, flete, descuento) por emisor, estado y CFOP.
- Exportación de facturas o ítems (CSV/JSON) y copia JSON con el XML original.
- Cuenta, empresa (CNPJ validado, logo con carga), planes con límite mensual de facturas, pago Mercado Pago/Stripe en 1 a 12 cuotas o parcial, webhooks firmados, recuperación de contraseña por SMTP.
- Pantalla de planes: cambiar de plan, pagar el resto, descargar recibo y cancelar el pedido.
- Con credencial de prueba (`sk_test_`/`pk_test_` o `TEST-`), un aviso explica cómo simular el pago antes de abrir el checkout. El servidor envía solo un booleano.
- Interfaz en inglés (predeterminado), portugués y español, incluidos los errores de la API.

Los emisores de los filtros y del informe se derivan de los XML importados y no tienen imagen; solo la empresa de la cuenta tiene logo.

## Stack

Vue 3 + Vite + TypeScript, Hono en Node 24, `node:sqlite`, `fast-xml-parser`, `unplugin-icons` (MingCute), EB Garamond, Figtree y Space Mono embebidas (sin CDN). Un proceso sirve la API y el cliente compilado.

## Ejecutar

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Desarrollo: `npm run dev` (Vite en 5173, con proxy de `/api` a 8787; ejecute `npm start` a la vez).

## Configurar

Copie `.env.example` a `.env` (o defina las variables en la plataforma). Todo es por entorno:

| Variable | Función |
| --- | --- |
| `PORT`, `APP_URL`, `DANVO_DB` | Puerto, URL pública, archivo SQLite |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Correo de recuperación de contraseña. Sin esto, la recuperación responde con un error claro |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Pago Stripe y webhook firmado (`/api/webhooks/stripe`) |
| `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` | Pago Mercado Pago y webhook firmado (`/api/webhooks/mercadopago`) |
| `DANVO_WEBHOOK_URL`, `DANVO_WEBHOOK_SECRET` | Evento `nfe.imported` firmado, opcional, para integrar cobro o contabilidad |

Sin proveedor de pago, el checkout responde "no configurado"; no hay modo demo ni cuenta sembrada.

### Evento de salida

Con las dos variables `DANVO_WEBHOOK_*`, cada factura importada envía un POST con el sobre JSON `{ id, type: "nfe.imported", version: 1, createdAt, data }` y las cabeceras `Danvo-Event-Id` (clave de idempotencia), `Danvo-Timestamp` y `Danvo-Signature: v1=<hex>`, firma HMAC-SHA256 de `timestamp.cuerpo` con el secreto compartido. La entrega reintenta tres veces y nunca bloquea la importación.

## Despliegue

Docker: `docker compose up --build` (datos en el volumen `danvo-data`). Cualquier host Node 24 sirve: `npm ci && npm run build && npm start` detrás de HTTPS, con las variables de arriba y disco persistente para `DANVO_DB`. La cookie de sesión es `Secure` cuando la solicitud llega por https o `X-Forwarded-Proto: https`.

## Verificar

```bash
npm run check      # vue-tsc + tsc + eslint
npm test           # Vitest: parser, clave y CNPJ, flujo de la API, aislamiento, webhooks
npm run test:e2e   # Playwright: recorrido completo, idiomas, movimiento reducido, 390px
npm run screenshots
npm run fixtures   # regenera los XML ficticios de NF-e
```
