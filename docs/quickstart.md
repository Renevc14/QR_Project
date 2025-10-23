# Guía de Inicio Rápido

## Resumen de 5 Minutos

Esta guía te permitirá tener el sistema funcionando localmente en menos de 10 minutos.

---

## 1. Configurar Supabase (3 min)

### Crear Proyecto

1. Ve a https://supabase.com y crea una cuenta
2. Crea un nuevo proyecto
3. Espera a que termine la inicialización
4. Ve a **Settings → API** y copia:
   - `Project URL`
   - `anon public` key
   - `service_role` key (secreto)

### Aplicar Schema

1. Ve a **SQL Editor**
2. Abre `supabase/migrations/001_initial_schema.sql` en tu editor
3. Copia todo el contenido
4. Pégalo en el SQL Editor y presiona **RUN**
5. Verifica que aparezcan 3 tablas: `events`, `guests`, `smartsheet_sync_log`

### (Opcional) Datos de Prueba

1. Abre `supabase/seed.sql`
2. Copia y ejecuta en SQL Editor
3. Esto crea un evento de ejemplo con 5 invitados

---

## 2. Configurar Smartsheet (2 min)

### Obtener API Key

1. Ve a https://app.smartsheet.com
2. **Account → Apps & Integrations → API Access**
3. Genera un nuevo token
4. Copia y guarda el token

### Crear Hoja

1. Crea una nueva hoja con estas columnas exactas:

| Name | Email | QR Code | Checked In |
|------|-------|---------|------------|
|      |       |         |            |

2. **Importante:** Los nombres deben ser exactos (mayúsculas/minúsculas)
3. Columna "Checked In" debe ser tipo **Checkbox**
4. Copia el ID del sheet desde la URL

---

## 3. Configurar Frontend (3 min)

```bash
# 1. Ir a la carpeta frontend
cd frontend

# 2. Instalar dependencias
npm install

# 3. Crear archivo .env.local
cp .env.local.example .env.local

# 4. Editar .env.local con tus credenciales
# (Usa nano, vim, notepad, VS Code, etc.)
```

Tu `.env.local` debe verse así:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 4. Desplegar Edge Functions (2 min)

```bash
# 1. Instalar Supabase CLI
npm install -g supabase

# 2. Login
supabase login

# 3. Link proyecto
supabase link --project-ref your-project-ref
# (El ref está en la URL de tu proyecto)

# 4. Deploy functions
supabase functions deploy checkin
supabase functions deploy sync-smartsheet
supabase functions deploy generate-qr

# 5. Configurar secrets
supabase secrets set SMARTSHEET_API_KEY=tu_api_key_aqui
supabase secrets set SMARTSHEET_SHEET_ID=tu_sheet_id_aqui
```

---

## 5. ¡Listo! Ejecutar

```bash
cd frontend
npm run dev
```

Abre http://localhost:3000

---

## Primeros Pasos

### A. Sincronizar Invitados desde Smartsheet

1. Agrega algunos invitados en tu hoja de Smartsheet
2. En el dashboard, presiona **"Sincronizar Smartsheet"**
3. Los invitados aparecerán en la tabla

### B. Generar QRs con API

```bash
curl -X POST http://localhost:3000/api/generate-qr \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "tu-event-id",
    "guests": [
      {"name": "Juan Pérez", "email": "juan@test.com"},
      {"name": "María García", "email": "maria@test.com"}
    ]
  }'
```

O usa la interfaz web (próximamente).

### C. Probar Check-in

**Opción 1: Escanear QR**
1. Ve a `/scanner`
2. Permite acceso a la cámara
3. Escanea un QR code que contenga el texto del código (ej: `QR-ABC123`)

**Opción 2: Manualmente vía API**

```bash
curl -X POST https://your-project.supabase.co/functions/v1/checkin \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"qr_code": "QR-ABC123"}'
```

### D. Ver Dashboard en Tiempo Real

1. Abre el dashboard en una ventana
2. Abre `/scanner` en otra ventana
3. Haz check-in de un invitado
4. **Observa cómo se actualiza automáticamente el dashboard** ✨

---

## Estructura de Archivos

```
qr-access-control/
├── supabase/
│   ├── migrations/           # SQL schemas
│   └── functions/            # Edge Functions
├── frontend/
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── hooks/            # Custom hooks
│   │   ├── lib/              # Utilities
│   │   └── pages/            # Next.js pages
│   └── package.json
├── shared/
│   └── types.ts              # TypeScript types
└── docs/                     # Documentación
```

---

## Solución Rápida de Problemas

### No aparecen invitados
- Verifica que ejecutaste las migraciones SQL
- Revisa que el `event_id` seleccionado tenga invitados
- Ejecuta sincronización con Smartsheet

### Error de CORS
- Asegúrate de estar usando las URLs correctas en `.env.local`
- Verifica que no haya espacios extra en las variables

### Cámara no funciona
- Permite permisos en el navegador
- Usa Chrome/Edge (mejor compatibilidad)
- En producción, **HTTPS es obligatorio** para acceso a cámara

### Sincronización falla
- Verifica el API Key de Smartsheet
- Confirma que el Sheet ID sea correcto
- Revisa que los nombres de columnas coincidan exactamente
- Mira los logs: `supabase functions logs sync-smartsheet`

### Realtime no actualiza
- Verifica que Supabase Realtime esté habilitado (Settings → API → Realtime)
- Revisa las políticas RLS en las tablas
- Refresca la página

---

## Próximos Pasos

✅ **Funcionando localmente**

Ahora puedes:

1. **Personalizar UI**: Edita componentes en `frontend/src/components/`
2. **Agregar features**:
   - Exportar reportes
   - Notificaciones push
   - Multi-idioma
3. **Deploy a producción**: Sigue `docs/deployment.md`
4. **Múltiples eventos**: Crea más eventos en Supabase
5. **Webhooks**: Implementa sync automático con Smartsheet webhooks

---

## Comandos Útiles

```bash
# Ver logs de functions
supabase functions logs checkin --tail

# Ejecutar migraciones
supabase db reset

# Backup database
supabase db dump -f backup.sql

# Frontend
npm run dev        # Desarrollo
npm run build      # Build producción
npm run start      # Run producción
npm run lint       # Linter
```

---

## Ayuda

- 📚 Documentación completa: `docs/`
- 🏗️ Arquitectura: `docs/architecture.md`
- 🚀 Deployment: `docs/deployment.md`
- 🔌 API: `docs/api.md`
- 🐛 Issues: https://github.com/your-repo/issues

---

¡Listo! Tienes un sistema completo de control de accesos funcionando. 🎉
