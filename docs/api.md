# Documentación de API

## Base URL

```
https://your-project.supabase.co/functions/v1
```

## Autenticación

Todas las peticiones requieren el header `Authorization`:

```
Authorization: Bearer YOUR_SUPABASE_ANON_KEY
```

Para operaciones administrativas, usar `service_role_key`.

---

## Endpoints

### 1. Check-in

Registra el check-in de un invitado mediante su código QR.

**Endpoint:** `POST /checkin`

**Request:**
```json
{
  "qr_code": "QR-ABC123XYZ789",
  "event_id": "uuid-optional"
}
```

**Response Success (200):**
```json
{
  "success": true,
  "guest": {
    "id": "uuid",
    "event_id": "uuid",
    "name": "Juan Pérez",
    "email": "juan@example.com",
    "qr_code": "QR-ABC123XYZ789",
    "checked_in": true,
    "checked_in_at": "2025-10-16T10:30:00Z",
    "smartsheet_row_id": "123456",
    "synced_at": "2025-10-16T10:30:05Z",
    "created_at": "2025-10-01T00:00:00Z",
    "updated_at": "2025-10-16T10:30:00Z"
  },
  "message": "Welcome Juan Pérez! Check-in successful"
}
```

**Response Error (404):**
```json
{
  "success": false,
  "message": "Guest not found with this QR code"
}
```

**Response Error (409 - Ya registrado):**
```json
{
  "success": false,
  "guest": { ... },
  "message": "Juan Pérez already checked in at 2025-10-16T09:00:00Z"
}
```

**Códigos de Estado:**
- `200`: Check-in exitoso
- `400`: QR code no proporcionado
- `404`: Invitado no encontrado
- `409`: Ya hizo check-in
- `500`: Error del servidor

---

### 2. Sincronización con Smartsheet

Sincroniza datos entre Supabase y Smartsheet de forma bidireccional.

**Endpoint:** `POST /sync-smartsheet`

#### 2.1 Pull (Smartsheet → Supabase)

Importa invitados desde Smartsheet.

**Request:**
```json
{
  "action": "pull",
  "event_id": "uuid-optional"
}
```

**Response:**
```json
{
  "success": true,
  "pulled": 50,
  "pushed": 0,
  "errors": []
}
```

#### 2.2 Push (Supabase → Smartsheet)

Actualiza check-ins en Smartsheet.

**Request:**
```json
{
  "action": "push",
  "event_id": "uuid-optional"
}
```

**Response:**
```json
{
  "success": true,
  "pulled": 0,
  "pushed": 15,
  "errors": []
}
```

#### 2.3 Push Single

Actualiza un invitado específico.

**Request:**
```json
{
  "action": "push_single",
  "guest_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "pulled": 0,
  "pushed": 1,
  "errors": []
}
```

**Response con Errores:**
```json
{
  "success": false,
  "pulled": 45,
  "pushed": 0,
  "errors": [
    "Error upserting Juan Pérez: duplicate key",
    "Row 5: missing required field"
  ]
}
```

**Notas:**
- `pull` hace upsert por `qr_code` (no duplica invitados)
- `push` solo actualiza invitados con `checked_in = true` y `smartsheet_row_id` presente
- Los errores no detienen el proceso completo, se reportan al final

---

### 3. Generar Códigos QR

Crea invitados con códigos QR únicos.

**Endpoint:** `POST /generate-qr`

**Request:**
```json
{
  "event_id": "uuid",
  "guests": [
    {
      "name": "María García",
      "email": "maria@example.com"
    },
    {
      "name": "Carlos López",
      "email": "carlos@example.com"
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "created": 2,
  "guests": [
    {
      "id": "uuid1",
      "event_id": "uuid",
      "name": "María García",
      "email": "maria@example.com",
      "qr_code": "QR-A1B2C3D4E5F6",
      "checked_in": false,
      "created_at": "2025-10-16T10:00:00Z"
    },
    {
      "id": "uuid2",
      "event_id": "uuid",
      "name": "Carlos López",
      "email": "carlos@example.com",
      "qr_code": "QR-X9Y8Z7W6V5U4",
      "checked_in": false,
      "created_at": "2025-10-16T10:00:00Z"
    }
  ],
  "errors": []
}
```

**Response con Errores:**
```json
{
  "success": false,
  "created": 1,
  "guests": [ ... ],
  "errors": [
    "Error creating Juan Pérez: duplicate email"
  ]
}
```

**Códigos de Estado:**
- `200`: Procesado (revisar `success` y `errors`)
- `400`: Parámetros faltantes
- `404`: Evento no encontrado
- `500`: Error del servidor

---

## Queries Directas a Supabase

### Obtener Eventos

```typescript
const { data, error } = await supabase
  .from('events')
  .select('*')
  .order('event_date', { ascending: false });
```

### Obtener Invitados de un Evento

```typescript
const { data, error } = await supabase
  .from('guests')
  .select('*')
  .eq('event_id', eventId)
  .order('created_at', { ascending: false });
```

### Obtener Estadísticas

```typescript
const { count: total } = await supabase
  .from('guests')
  .select('*', { count: 'exact', head: true })
  .eq('event_id', eventId);

const { count: checkedIn } = await supabase
  .from('guests')
  .select('*', { count: 'exact', head: true })
  .eq('event_id', eventId)
  .eq('checked_in', true);
```

### Suscripción Realtime

```typescript
const channel = supabase
  .channel('guests_changes')
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'guests',
      filter: `event_id=eq.${eventId}`
    },
    (payload) => {
      console.log('Change:', payload);
    }
  )
  .subscribe();
```

---

## Rate Limits

### Supabase
- Free tier: 500 requests/minuto
- Pro: Sin límite

### Smartsheet API
- 300 requests/minuto por token
- Recomendación: batch updates cuando sea posible

---

## Webhooks (Futuro)

Para recibir notificaciones de Smartsheet en tiempo real:

**Endpoint:** `POST /webhooks/smartsheet`

```json
{
  "scope": "sheet",
  "scopeObjectId": 123456,
  "events": [
    {
      "objectType": "row",
      "action": "created",
      "rowId": 789
    }
  ]
}
```

---

## Ejemplos de Uso

### cURL

```bash
# Check-in
curl -X POST https://your-project.supabase.co/functions/v1/checkin \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"qr_code": "QR-TEST123"}'

# Sincronizar
curl -X POST https://your-project.supabase.co/functions/v1/sync-smartsheet \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action": "pull"}'
```

### JavaScript/TypeScript

```typescript
// Check-in
const response = await fetch(
  `${SUPABASE_URL}/functions/v1/checkin`,
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ qr_code: 'QR-TEST123' })
  }
);

const data = await response.json();
console.log(data);
```

### Python

```python
import requests

url = f"{SUPABASE_URL}/functions/v1/checkin"
headers = {
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json"
}
payload = {"qr_code": "QR-TEST123"}

response = requests.post(url, headers=headers, json=payload)
print(response.json())
```

---

## Errores Comunes

### 401 Unauthorized
- Verificar que el token sea válido
- Asegurar que el header `Authorization` esté presente

### 403 Forbidden
- Verificar políticas RLS en Supabase
- Usar `service_role_key` para operaciones admin

### 500 Internal Server Error
- Revisar logs: `supabase functions logs <function-name>`
- Verificar variables de entorno (Smartsheet API Key, Sheet ID)

### CORS Error
- Configurar dominios permitidos en Supabase Dashboard
- Asegurar que el frontend use HTTPS en producción
