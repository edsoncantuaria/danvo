# Kevlo

XML de la NF-e abierto como hoja fiscal legible: emisor, destinatario, ítems densos con NCM/CFOP, impuesto por ítem y por total, cuotas, transporte, sello del protocolo y código de barras de la clave de acceso. Importación de un archivo o del lote del mes, búsqueda, filtro por estado y período, suma de impuestos por CFOP y exportación en CSV/JSON para el contador.

![Landing de Kevlo](docs/assets/landing-1440.png)
![Hoja fiscal](docs/assets/folha-1440.png)
![Informe del período](docs/assets/relatorio-1440.png)
![Hoja en el celular](docs/assets/folha-390.png)

## Qué hace

- Importación en lote de `nfeProc`, `NFe` suelta y `procEventoNFe` (cancelación, carta de corrección), con error por archivo, duplicidad por clave y rechazo de XXE.
- Validación de la clave de acceso (44 dígitos, dígito verificador módulo 11), sello de protocolo/estado: autorizada, cancelada, denegada, esperando.
- Hoja tipo DANFE con código de barras Code128, hoja de impresión propia, búsqueda, filtros por estado/período con calendario propio, ordenación y totales del período.
- Informe de impuestos por período y CFOP; exportación CSV/JSON de facturas e ítems.
- Cuenta, empresa con logo (subida propia, vista previa, magic bytes), planes con límite mensual de facturas, checkout Mercado Pago/Stripe en 1–12 cuotas o pago parcial, webhooks firmados, recuperación de contraseña por SMTP.
- Interfaz en portugués, inglés y español.

Planes: Livre (20 facturas/mes, gratis), Essencial (300/mes, R$ 348/año), Profissional (2.000/mes, R$ 948/año), Escritório (10.000/mes, R$ 2.148/año).

## Stack

Vue 3 + Vite + TypeScript, Hono en Node 24, `node:sqlite`, `fast-xml-parser`, IBM Plex Sans. Un proceso sirve la API y el cliente compilado.

## Ejecutar

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Desarrollo: `npm run dev` (Vite en 5173, con proxy de `/api` a 8787 — ejecuta `npm start` en paralelo).

## Configurar

Copia `.env.example` a `.env` (o define las variables en la plataforma). Todo solo por entorno: `PORT`, `APP_URL`, `KEVLO_DB`, `SMTP_*` para recuperación de contraseña, `STRIPE_*` y `MERCADO_PAGO_*` para checkout y webhooks firmados. Sin proveedor, el checkout devuelve un error claro de no configurado — sin modo demo. Sin SMTP, la recuperación también falla claro.

## Despliegue

Docker: `docker compose up --build` (datos en el volumen `kevlo-data`). Cualquier host Node 24 sirve: `npm ci && npm run build && npm start` tras HTTPS, con las variables anteriores y disco persistente para `KEVLO_DB`.

## Verificar

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
npm run fixtures
```

Las fixtures en `test/fixtures/` son XML de NF-e ficticios, estructuralmente reales, con clave correcta y etiqueta de ficticio dentro del archivo.

## Licencia

MIT. Ver [LICENSE](LICENSE). English: [README.md](README.md) · Português: [README.pt-BR.md](README.pt-BR.md)
