# QR Access Control System

Sistema de control de accesos para eventos con códigos QR únicos, integración con Smartsheet y dashboard en tiempo real.

## Stack Tecnológico

- **Backend**: Supabase (PostgreSQL + Edge Functions + Realtime)
- **Frontend**: Next.js 14 (React, TypeScript, Tailwind CSS)
- **Integración**: Smartsheet API
- **QR**: qrcode.js

## Estructura del Proyecto

```
qr-access-control/
├── supabase/              # Configuración de Supabase
│   ├── migrations/        # Migraciones SQL
│   └── functions/         # Edge Functions
├── frontend/              # Aplicación Next.js
├── shared/                # Tipos compartidos
└── docs/                  # Documentación
```

## Instalación Rápida

### 1. Configurar Supabase

```bash
# Instalar Supabase CLI
npm install -g supabase

# Iniciar proyecto local (opcional)
supabase init

# Aplicar migraciones
supabase db push
```

### 2. Configurar Variables de Entorno

```bash
cp .env.example .env
# Editar .env con tus credenciales
```

### 3. Instalar y ejecutar Frontend

```bash
cd frontend
npm install
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`

## Flujo de Trabajo

1. **Generación de QR**: Se generan códigos QR únicos para cada invitado
2. **Sincronización**: Los invitados se sincronizan desde Smartsheet
3. **Escaneo**: Al escanear un QR, se marca el check-in en Supabase
4. **Actualización**: El estado se sincroniza de vuelta a Smartsheet
5. **Dashboard**: Visualización en tiempo real de todos los check-ins

## Características

✅ Códigos QR únicos por invitado
✅ Check-in instantáneo
✅ Sincronización bidireccional con Smartsheet
✅ Dashboard en tiempo real
✅ Estadísticas del evento
✅ PWA para uso móvil
✅ Escalable a múltiples eventos

## Despliegue

Ver [docs/deployment.md](docs/deployment.md) para instrucciones detalladas.

## Licencia

MIT
