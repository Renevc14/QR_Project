# Guía de Despliegue

## Prerrequisitos

- Cuenta en Supabase (https://supabase.com)
- Cuenta en Smartsheet con API habilitada
- Node.js 18+ instalado
- Git instalado

## Paso 1: Configurar Supabase

### 1.1 Crear Proyecto

1. Ve a https://app.supabase.com
2. Crea un nuevo proyecto
3. Guarda las credenciales:
   - `Project URL`
   - `anon key`
   - `service_role key`

### 1.2 Aplicar Migraciones

**Opción A: Usando Supabase Dashboard**

1. Ve a SQL Editor en tu proyecto
2. Copia el contenido de `supabase/migrations/001_initial_schema.sql`
3. Ejecuta el script
4. (Opcional) Ejecuta `supabase/seed.sql` para datos de prueba

**Opción B: Usando Supabase CLI**

```bash
# Instalar CLI
npm install -g supabase

# Inicializar proyecto
supabase init

# Vincular proyecto
supabase link --project-ref your-project-ref

# Aplicar migraciones
supabase db push

# (Opcional) Seed data
supabase db reset --db-url your-db-url
```

### 1.3 Desplegar Edge Functions

```bash
# Login
supabase login

# Deploy functions
supabase functions deploy checkin
supabase functions deploy sync-smartsheet
supabase functions deploy generate-qr

# Configurar secrets
supabase secrets set SMARTSHEET_API_KEY=your_api_key
supabase secrets set SMARTSHEET_SHEET_ID=your_sheet_id
```

## Paso 2: Configurar Smartsheet

### 2.1 Obtener API Key

1. Ve a https://app.smartsheet.com/b/home
2. Account → Apps & Integrations → API Access
3. Genera un nuevo token de acceso
4. Guarda el token de forma segura

### 2.2 Preparar Hoja

Crea una hoja con las siguientes columnas:

| Name | Email | QR Code | Checked In |
|------|-------|---------|------------|
| Text | Text  | Text    | Checkbox   |

**Importante:** Los nombres de columnas deben coincidir exactamente.

### 2.3 Obtener Sheet ID

El ID está en la URL de tu hoja:
```
https://app.smartsheet.com/sheets/xxxxxxxxxxxxx
                                  ↑ Este es el ID
```

## Paso 3: Configurar Frontend

### 3.1 Clonar e Instalar

```bash
cd frontend
npm install
```

### 3.2 Variables de Entorno

Crea archivo `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 3.3 Desarrollo Local

```bash
npm run dev
```

La app estará en `http://localhost:3000`

### 3.4 Build de Producción

```bash
npm run build
npm start
```

## Paso 4: Desplegar Frontend

### Opción A: Vercel (Recomendado)

1. Instala Vercel CLI:
```bash
npm install -g vercel
```

2. Deploy:
```bash
cd frontend
vercel
```

3. Configura variables de entorno en Vercel Dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

4. Redeploy:
```bash
vercel --prod
```

### Opción B: Netlify

1. Build:
```bash
cd frontend
npm run build
```

2. Deploy carpeta `.next`:
```bash
netlify deploy --prod --dir=.next
```

### Opción C: Docker

Crea `frontend/Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

Build y run:
```bash
docker build -t qr-access-control .
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_SUPABASE_URL=your_url \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key \
  qr-access-control
```

## Paso 5: Verificación

### 5.1 Test Backend

```bash
# Test checkin function
curl -X POST https://your-project.supabase.co/functions/v1/checkin \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"qr_code": "test-qr-code"}'

# Test sync function
curl -X POST https://your-project.supabase.co/functions/v1/sync-smartsheet \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action": "pull"}'
```

### 5.2 Test Frontend

1. Abre el dashboard
2. Verifica que carguen las estadísticas
3. Prueba la sincronización con Smartsheet
4. Ve a `/scanner` y prueba el escaneo QR

## Paso 6: Configuración Adicional

### 6.1 CORS (si es necesario)

En Supabase Dashboard → Settings → API:
- Agrega tu dominio a "Site URL"
- Agrega dominios adicionales a "Redirect URLs"

### 6.2 Sincronización Automática

Para sincronización periódica, configura un cron job:

**Usando GitHub Actions:**

Crea `.github/workflows/sync.yml`:

```yaml
name: Sync Smartsheet
on:
  schedule:
    - cron: '*/5 * * * *'  # Cada 5 minutos
  workflow_dispatch:

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - name: Sync
        run: |
          curl -X POST ${{ secrets.SUPABASE_URL }}/functions/v1/sync-smartsheet \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{"action": "push"}'
```

### 6.3 PWA (Progressive Web App)

Para uso móvil offline, agrega `frontend/public/manifest.json`:

```json
{
  "name": "QR Access Control",
  "short_name": "QR Access",
  "description": "Sistema de control de accesos con QR",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#3b82f6",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

Y en `frontend/src/pages/_app.tsx`:

```tsx
import Head from 'next/head';

<Head>
  <link rel="manifest" href="/manifest.json" />
  <meta name="theme-color" content="#3b82f6" />
</Head>
```

## Troubleshooting

### Error: "Failed to fetch"
- Verifica que las URLs en `.env.local` sean correctas
- Revisa CORS en Supabase Dashboard

### Error: "Smartsheet API error"
- Verifica que el API Key sea válido
- Confirma que el Sheet ID sea correcto
- Revisa permisos del token en Smartsheet

### Realtime no funciona
- Verifica que Realtime esté habilitado en Supabase
- Revisa las políticas RLS
- Confirma que el canal esté correctamente suscrito

### QR Scanner no abre cámara
- Verifica permisos del navegador
- Usa HTTPS (requerido para acceso a cámara)
- Prueba en diferentes navegadores

## Monitoreo

### Logs de Edge Functions

```bash
supabase functions logs checkin
supabase functions logs sync-smartsheet
```

### Métricas

En Supabase Dashboard:
- Database → Performance
- Edge Functions → Invocations
- Realtime → Connections

## Mantenimiento

### Backups

Supabase hace backups automáticos, pero también puedes exportar:

```bash
supabase db dump -f backup.sql
```

### Actualizar Dependencias

```bash
cd frontend
npm update
npm audit fix
```

### Monitorear Sincronización

Query para ver logs:

```sql
SELECT * FROM smartsheet_sync_log
ORDER BY created_at DESC
LIMIT 100;
```
