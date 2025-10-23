# Configuración de Smartsheet

Guía detallada para configurar Smartsheet para el sistema de control de accesos.

---

## 1. Obtener API Key

### Paso a Paso

1. Inicia sesión en https://app.smartsheet.com
2. Haz clic en tu avatar (esquina superior derecha)
3. Selecciona **"Apps & Integrations"**
4. Ve a **"API Access"**
5. Haz clic en **"Generate new access token"**
6. Dale un nombre descriptivo (ej: "QR Access Control")
7. **Copia el token inmediatamente** (solo se muestra una vez)
8. Guárdalo de forma segura (contraseña manager, .env)

### Permisos del Token

El token tendrá acceso a:
- ✅ Leer hojas
- ✅ Crear/modificar filas
- ✅ Actualizar celdas

**Nota:** El token tiene los mismos permisos que tu cuenta de usuario.

---

## 2. Crear Hoja de Invitados

### Estructura Requerida

Crea una nueva hoja con estas columnas **exactas**:

| # | Column Name | Column Type | Required | Description |
|---|-------------|-------------|----------|-------------|
| 1 | Name        | Text/Number | Sí       | Nombre completo del invitado |
| 2 | Email       | Text/Number | No       | Email de contacto |
| 3 | QR Code     | Text/Number | Sí       | Código QR único (generado por el sistema) |
| 4 | Checked In  | Checkbox    | Sí       | Estado de check-in |

### Configuración Visual

```
┌─────────────┬──────────────────────┬─────────────────┬─────────────┐
│    Name     │        Email         │    QR Code      │ Checked In  │
├─────────────┼──────────────────────┼─────────────────┼─────────────┤
│ Juan Pérez  │ juan@example.com     │ QR-ABC123XYZ    │     ☐       │
│ María García│ maria@example.com    │ QR-DEF456UVW    │     ☑       │
│ Carlos López│ carlos@example.com   │ QR-GHI789RST    │     ☐       │
└─────────────┴──────────────────────┴─────────────────┴─────────────┘
```

### Pasos Detallados

1. **Crear Hoja:**
   - Clic en **"Create"** → **"Grid"**
   - Nombre: "Control Accesos - [Nombre del Evento]"

2. **Configurar Columnas:**

   **Columna 1: Name**
   - Tipo: Text/Number
   - Ancho: ~200px
   - Primary Column: Sí (recomendado)

   **Columna 2: Email**
   - Tipo: Text/Number
   - Ancho: ~250px
   - Opcional: Agregar validación de email

   **Columna 3: QR Code**
   - Tipo: Text/Number
   - Ancho: ~150px
   - Formato: Monospace (opcional)

   **Columna 4: Checked In**
   - Tipo: **Checkbox** (importante!)
   - Ancho: ~100px

3. **Configurar Formato (Opcional):**
   - Freeze top row (header)
   - Agregar filtros
   - Conditional formatting para "Checked In" = ✓ → verde

### Columnas Adicionales (Opcional)

Puedes agregar más columnas para tu uso interno, pero estas 4 son las mínimas requeridas:

| Column Name | Type | Description |
|-------------|------|-------------|
| Phone | Text | Teléfono de contacto |
| Company | Text | Empresa del invitado |
| VIP | Checkbox | Invitado VIP |
| Notes | Text | Notas adicionales |

**Nota:** El sistema solo leerá/escribirá las 4 columnas principales.

---

## 3. Obtener Sheet ID

El Sheet ID es necesario para la configuración.

### Método 1: Desde la URL

Abre tu hoja en Smartsheet. La URL se verá así:

```
https://app.smartsheet.com/sheets/xxxxxxxxxxxxxxxxxxxxxx
                                  ↑
                          Este es tu Sheet ID
```

Ejemplo:
```
https://app.smartsheet.com/sheets/5678901234567890
                                  ↑
                          Sheet ID: 5678901234567890
```

### Método 2: Vía API

```bash
curl https://api.smartsheet.com/2.0/sheets \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Busca tu hoja en la respuesta y copia el `id`.

---

## 4. Poblar la Hoja

### Opción A: Manualmente

Agrega filas con datos de ejemplo:

| Name | Email | QR Code | Checked In |
|------|-------|---------|------------|
| Juan Pérez | juan@test.com | | ☐ |
| María García | maria@test.com | | ☐ |

**Importante:** Deja la columna "QR Code" vacía inicialmente.

### Opción B: Importar desde CSV

1. Prepara un archivo CSV:

```csv
Name,Email,QR Code,Checked In
Juan Pérez,juan@example.com,,false
María García,maria@example.com,,false
Carlos López,carlos@example.com,,false
```

2. En Smartsheet: **File → Import → CSV**
3. Mapea las columnas correctamente

### Opción C: Usar Edge Function

Usa la función `generate-qr` para crear invitados con QR codes:

```bash
curl -X POST https://your-project.supabase.co/functions/v1/generate-qr \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "your-event-id",
    "guests": [
      {"name": "Juan Pérez", "email": "juan@test.com"},
      {"name": "María García", "email": "maria@test.com"}
    ]
  }'
```

Luego sincroniza:

```bash
curl -X POST https://your-project.supabase.co/functions/v1/sync-smartsheet \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action": "push"}'
```

---

## 5. Configurar Sincronización

### Variables de Entorno

En Supabase, configura los secrets:

```bash
supabase secrets set SMARTSHEET_API_KEY=tu_api_key_de_32_caracteres
supabase secrets set SMARTSHEET_SHEET_ID=5678901234567890
```

### Verificar Conexión

Test manual:

```bash
curl https://api.smartsheet.com/2.0/sheets/YOUR_SHEET_ID \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Deberías recibir los datos de tu hoja.

---

## 6. Flujo de Sincronización

### Pull: Smartsheet → Supabase

1. Agrega invitados en Smartsheet (sin QR codes)
2. En el dashboard, presiona **"Sincronizar Smartsheet"**
3. El sistema:
   - Lee todas las filas
   - Genera QR codes únicos si faltan
   - Crea/actualiza registros en Supabase
   - Guarda el `row_id` de Smartsheet

### Push: Supabase → Smartsheet

1. Un invitado hace check-in (escanea QR)
2. El sistema automáticamente:
   - Actualiza `checked_in = true` en Supabase
   - Busca el `smartsheet_row_id`
   - Actualiza la celda "Checked In" en Smartsheet a ☑

---

## 7. Permisos y Compartir

### Compartir Hoja con Tu Equipo

1. Clic en **"Share"** (esquina superior derecha)
2. Agrega usuarios por email
3. Permisos recomendados:
   - **Viewer:** Solo lectura (para supervisores)
   - **Editor:** Puede modificar (para staff del evento)
   - **Admin:** Control total (para ti)

**Nota:** El API token tiene los mismos permisos que tu cuenta, independiente de los permisos de otros usuarios.

---

## 8. Webhooks (Avanzado)

Para sincronización en tiempo real, configura webhooks de Smartsheet.

### Crear Webhook

```bash
curl -X POST https://api.smartsheet.com/2.0/webhooks \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "QR Access Control Sync",
    "callbackUrl": "https://your-project.supabase.co/functions/v1/webhooks/smartsheet",
    "scope": "sheet",
    "scopeObjectId": YOUR_SHEET_ID,
    "events": ["*.*"],
    "version": 1
  }'
```

### Verificar Webhook

```bash
curl https://api.smartsheet.com/2.0/webhooks \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Nota:** Esto requiere implementar el endpoint de webhook (no incluido en v1).

---

## 9. Backup y Exportación

### Exportar Manualmente

1. **File → Export → Excel**
2. O **File → Export → PDF**

### Via API

```bash
# Exportar como Excel
curl https://api.smartsheet.com/2.0/sheets/YOUR_SHEET_ID/export?format=xlsx \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -o backup.xlsx

# Exportar como PDF
curl https://api.smartsheet.com/2.0/sheets/YOUR_SHEET_ID/export?format=pdf \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -o backup.pdf
```

---

## 10. Troubleshooting

### Error: "Invalid Access Token"
- Regenera el token en Smartsheet
- Actualiza el secret en Supabase: `supabase secrets set SMARTSHEET_API_KEY=nuevo_token`

### Error: "Sheet not found"
- Verifica el Sheet ID en la URL
- Confirma que tu cuenta tenga acceso a la hoja

### Error: "Column not found"
- Revisa que los nombres de columnas sean exactos (case-sensitive)
- Columna "Checked In" debe ser tipo Checkbox

### No se actualiza el checkbox
- Verifica que la columna sea tipo Checkbox, no Text
- Asegúrate de que `smartsheet_row_id` esté guardado en Supabase

### Rate Limit Exceeded
- Smartsheet: 300 requests/min
- Implementa delay entre requests batch
- Usa webhooks en lugar de polling

---

## 11. Tips y Best Practices

✅ **Usa formatos consistentes:**
   - Fechas: ISO 8601 (YYYY-MM-DD)
   - Horas: 24h format

✅ **Agrega conditional formatting:**
   - Checked In = ☑ → Verde
   - Checked In = ☐ → Amarillo

✅ **Freeze rows/columns:**
   - Freeze top row (header)
   - Freeze primera columna (Name) si hay muchas columnas

✅ **Filtros:**
   - Agrega filtro por "Checked In"
   - Útil para ver quién falta

✅ **Notificaciones:**
   - Smartsheet puede enviar alerts automáticos
   - Configura en: **Automation → Create Alert**

✅ **Templates:**
   - Guarda la hoja como template
   - Reutiliza para futuros eventos

---

## Recursos Adicionales

- 📚 Smartsheet API Docs: https://smartsheet.redoc.ly/
- 🔑 API Rate Limits: https://smartsheet-platform.github.io/api-docs/#rate-limiting
- 🎓 Smartsheet Learning Center: https://help.smartsheet.com
- 💬 Soporte: https://www.smartsheet.com/support

---

¡Tu Smartsheet está listo para integrarse con el sistema! 🎉
