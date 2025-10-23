# Arquitectura del Sistema

## Diagrama General

```
┌─────────────────┐
│   Smartsheet    │
│  (Fuente datos) │
└────────┬────────┘
         │ API Key
         │
         ▼
┌─────────────────────────────────────────┐
│           Supabase Backend              │
│                                         │
│  ┌──────────────────────────────────┐  │
│  │   PostgreSQL Database            │  │
│  │   - events                       │  │
│  │   - guests                       │  │
│  │   - smartsheet_sync_log          │  │
│  └──────────────────────────────────┘  │
│                                         │
│  ┌──────────────────────────────────┐  │
│  │   Edge Functions                 │  │
│  │   - checkin                      │  │
│  │   - sync-smartsheet              │  │
│  │   - generate-qr                  │  │
│  └──────────────────────────────────┘  │
│                                         │
│  ┌──────────────────────────────────┐  │
│  │   Realtime Subscriptions         │  │
│  └──────────────────────────────────┘  │
└─────────────┬───────────────────────────┘
              │
              ▼
     ┌────────────────┐
     │   Next.js App  │
     │                │
     │  - Dashboard   │
     │  - QR Scanner  │
     │  - Real-time   │
     └────────────────┘
```

## Componentes Principales

### 1. Base de Datos (Supabase PostgreSQL)

**Tabla `events`:**
- Almacena información de eventos
- Campos: id, name, description, event_date, location, timestamps
- Relación 1:N con guests

**Tabla `guests`:**
- Almacena invitados y su estado de check-in
- Campos: id, event_id, name, email, qr_code (único), checked_in, checked_in_at, smartsheet_row_id, synced_at
- Índices en qr_code para búsqueda rápida
- Trigger automático para set checked_in_at

**Tabla `smartsheet_sync_log`:**
- Auditoría de sincronizaciones
- Campos: id, event_id, sync_type, status, records_affected, error_message

### 2. Edge Functions

**`checkin`:**
- POST endpoint para registrar check-in
- Recibe: `{ qr_code: string, event_id?: string }`
- Valida QR, actualiza guest, trigger sync con Smartsheet
- Responde con estado del check-in

**`sync-smartsheet`:**
- POST endpoint para sincronización bidireccional
- Acciones:
  - `pull`: Importar invitados desde Smartsheet
  - `push`: Actualizar check-ins en Smartsheet
  - `push_single`: Actualizar un invitado específico
- Usa Smartsheet API v2.0

**`generate-qr`:**
- POST endpoint para crear invitados con QR únicos
- Recibe: `{ event_id: string, guests: Array<{name, email}> }`
- Genera códigos alfanuméricos únicos (QR-XXXXXXXXXXXX)

### 3. Frontend (Next.js)

**Páginas:**
- `/` - Dashboard con estadísticas y lista de invitados
- `/scanner` - Interfaz de escaneo QR

**Componentes:**
- `StatsPanel` - Muestra métricas del evento
- `GuestList` - Tabla de invitados con actualizaciones en tiempo real
- `QRScanner` - Lector QR usando ZXing

**Hooks:**
- `useRealtimeGuests` - Suscripción a cambios en tabla guests
- `useStats` - Cálculo de estadísticas

## Flujos de Trabajo

### Flujo de Check-in

1. Usuario escanea QR en `/scanner`
2. Frontend llama a Edge Function `checkin`
3. Function busca guest por qr_code
4. Actualiza `checked_in = true` y `checked_in_at`
5. Trigger automático de sincronización con Smartsheet
6. Supabase Realtime notifica a todos los clientes conectados
7. Dashboard actualiza lista automáticamente

### Flujo de Sincronización

**Pull (Smartsheet → Supabase):**
1. Usuario presiona "Sincronizar" en dashboard
2. Frontend llama a `sync-smartsheet` con `action: 'pull'`
3. Function obtiene datos del sheet via API
4. Identifica columnas (Name, Email, QR Code, Checked In)
5. Upsert en tabla guests (por qr_code)
6. Log en smartsheet_sync_log

**Push (Supabase → Smartsheet):**
1. Ejecutado automáticamente tras check-in
2. Function busca guests con `checked_in = true` y `smartsheet_row_id` presente
3. Actualiza columna "Checked In" en Smartsheet
4. Marca `synced_at` en Supabase

## Seguridad

- **RLS (Row Level Security):** Habilitado en todas las tablas
- **API Keys:** Smartsheet API Key en variables de entorno
- **CORS:** Configurado en Edge Functions
- **Service Role:** Operaciones de escritura usan service_role_key

## Escalabilidad

### Para Múltiples Eventos

El sistema ya soporta múltiples eventos:
- Selector de eventos en dashboard
- Filtrado por `event_id` en queries
- Sincronización por evento

### Optimizaciones Futuras

1. **Caché:** Redis para QR codes frecuentes
2. **CDN:** Cloudflare para assets estáticos
3. **Índices:** Adicionales en `checked_in_at` para reportes
4. **Webhooks:** Smartsheet webhooks en lugar de polling
5. **Queue:** Sistema de colas para sincronizaciones masivas
