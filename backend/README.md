# Backend FastAPI - QR Access Control

Servidor FastAPI para generación y exportación de códigos QR para control de accesos a eventos.

## 🚀 Inicio Rápido

### 1. Instalar Dependencias

```bash
cd backend
pip install -r requirements.txt
```

### 2. Configurar Variables de Entorno

```bash
cp .env.example .env
# Editar .env con tus credenciales
```

### 3. Ejecutar el Servidor

```bash
python main.py
```

O con uvicorn directamente:

```bash
uvicorn main:app --reload --host localhost --port 8000
```

### 4. Acceder a la Documentación

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **Health Check:** http://localhost:8000/health

---

## 📚 Estructura del Proyecto

```
backend/
├── main.py                          # Aplicación principal
├── config.py                        # Configuración centralizada
├── requirements.txt                 # Dependencias Python
├── .env.example                     # Template de variables
└── app/
    ├── models.py                    # Modelos Pydantic
    ├── services/                    # Lógica de negocio
    │   ├── qr_service.py           # Generación de QR
    │   └── export_service.py        # Exportación (PDF, ZIP, CSV)
    └── routers/                     # Rutas de la API
        ├── qr.py                    # Endpoints: /api/qr/*
        └── export.py                # Endpoints: /api/export/*
```

---

## 🔌 Endpoints Principales

### QR Generation

**`GET /api/qr/{qr_code}`**
- Retorna imagen QR en PNG o SVG
- Parámetros: `format` (png/svg), `size` (100-1000)
- **Ejemplo:** `GET /api/qr/QR-ABC123?format=png&size=300`

**`POST /api/qr/generate`**
- Valida y genera un QR
- **Body:** `{"qr_code": "QR-ABC123", "size": 300, "format": "png"}`

**`GET /api/qr/info/{qr_code}`**
- Obtiene información técnica del QR
- **Ejemplo:** `GET /api/qr/info/QR-ABC123`

### Export

**`POST /api/export/pdf`**
- Exporta QRs a PDF
- **Body:**
```json
{
  "event_id": "550e8400-e29b",
  "qr_codes": ["QR-001", "QR-002"],
  "title": "Códigos de Acceso",
  "include_metadata": true
}
```

**`POST /api/export/zip`**
- Exporta QRs a ZIP (imágenes + CSV)
- **Body:**
```json
{
  "event_id": "550e8400-e29b",
  "qr_codes": ["QR-001", "QR-002"],
  "format": "png"
}
```

**`POST /api/export/csv`**
- Exporta lista de QRs como CSV
- **Body:** `{"event_id": "550e8400-e29b"}`

---

## 🔧 Configuración

### Variables de Entorno (.env)

```env
# FastAPI
DEBUG=True
HOST=localhost
PORT=8000

# Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key

# QR
QR_SIZE=300           # Píxeles
QR_MARGIN=2           # Módulos
QR_ERROR_CORRECTION=H # L, M, Q, H

# Export
EXPORT_TEMP_DIR=/tmp/qr_exports
MAX_EXPORT_SIZE=100   # Máximo de QRs por export
```

---

## 📝 Explicación de Servicios

### QRService (`app/services/qr_service.py`)

**Función:** Generar y manipular códigos QR usando Segno.

**Métodos principales:**

- **`generate_qr(qr_code: str)`**
  - Crea un objeto QR desde un string
  - Cachea resultados para evitar regeneraciones innecesarias
  - Retorna: objeto QR de Segno

- **`qr_to_png(qr_code: str, size: int)`**
  - Convierte QR a imagen PNG
  - Retorna: bytes PNG listos para servir
  - Usa escala dinámicamente según tamaño

- **`qr_to_svg(qr_code: str)`**
  - Convierte QR a imagen SVG escalable
  - Retorna: XML string SVG
  - Ideal para impresión

- **`get_qr_info(qr_code: str)`**
  - Obtiene información técnica del QR
  - Retorna: versión, modo, corrección de errores, etc.

- **`clear_cache()`**
  - Limpia cache en memoria
  - Libera recursos

### ExportService (`app/services/export_service.py`)

**Función:** Exportar QRs en múltiples formatos.

**Métodos principales:**

- **`export_to_pdf(qr_codes, title, include_metadata)`**
  - Genera PDF profesional con imágenes QR
  - Incluye tabla con código, número y fecha
  - Usa ReportLab para renderización
  - Retorna: bytes PDF

- **`export_to_zip(qr_codes, format, event_id)`**
  - Crea ZIP con imágenes individuales
  - Agrega archivo metadata.csv
  - Retorna: bytes ZIP

- **`export_to_csv(qr_codes, event_id, event_name)`**
  - Genera CSV con metadata
  - Columnas: Número, Código, Evento, Fecha, URL Check-in
  - Retorna: bytes CSV

---

## 🎯 Routers (Rutas)

### `app/routers/qr.py`

Define endpoints para operaciones de QR individuales:
- Obtener imagen QR
- Generar y validar QR
- Información técnica
- Limpiar cache

### `app/routers/export.py`

Define endpoints para exportación batch:
- PDF con múltiples QRs
- ZIP con imágenes
- CSV con metadata
- (Futuro) Batch de evento completo

---

## 🧪 Testing

### Test de endpoints básicos

```bash
# Health check
curl http://localhost:8000/health

# Generar QR PNG
curl "http://localhost:8000/api/qr/QR-TEST123?format=png" \
  -o test_qr.png

# Generar QR SVG
curl "http://localhost:8000/api/qr/QR-TEST123?format=svg" \
  -o test_qr.svg

# Información QR
curl http://localhost:8000/api/qr/info/QR-TEST123

# Exportar PDF
curl -X POST http://localhost:8000/api/export/pdf \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "test-event",
    "qr_codes": ["QR-001", "QR-002"],
    "title": "Test PDF"
  }' \
  -o test.pdf
```

---

## 🚢 Despliegue

### Producción Local

```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Docker

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Build y run:
```bash
docker build -t qr-backend .
docker run -p 8000:8000 -e DEBUG=False qr-backend
```

### Heroku / Railway / Render

1. Crear `Procfile`:
```
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

2. Desplegar:
```bash
git push heroku main
```

---

## 📊 Performance

- **Cache de QR:** Los QRs generados se cachean en memoria (máx 1000 QRs)
- **PDF Streaming:** Los PDFs se generan en memoria y se envían como stream
- **ZIP Compression:** Compresión DEFLATE para minimizar tamaño
- **Máximo batch:** 100 QRs por exportación (configurable)

---

## 🔐 Seguridad

- CORS configurado para localhost (ajustar en producción)
- Validación de entrada con Pydantic
- Rate limiting: Implementar en producción
- Autenticación: Futura integración con Supabase

---

## 📚 Documentación

Accede a:
- **Swagger:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

La documentación interactiva permite probar todos los endpoints directamente.

---

## ⚠️ Notas Importantes

1. **Supabase:** Los servicios de integración con Supabase están preparados pero no implementados en routers
2. **Cache:** Se limpia manualmente (no hay límite automático)
3. **Almacenamiento:** Los archivos se generan en memoria, no se guardan en disco
4. **Logging:** Se escribe en stdout; agregar file handler si es necesario

---

## 🤝 Contribución

- Mantener estructura de carpetas
- Documentar funciones con docstrings
- Agregar logging apropiado
- Validar entrada con Pydantic

---

## 📝 Licencia

MIT
