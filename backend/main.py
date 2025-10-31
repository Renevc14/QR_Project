"""
Aplicación principal de FastAPI.

Este módulo configura e inicializa la aplicación FastAPI con:
- Middleware de CORS (para comunicación con frontend)
- Routers de QR y exportación
- Documentación automática (Swagger)
- Manejo de errores global
- Logging

Estructura:
    - Configuración de la app
    - Registro de routers
    - Definición de endpoints raíz
    - Manejo de errores
    - Configuración de startup/shutdown
"""

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging
import sys
from datetime import datetime

from config import settings
from app.routers import qr, export
from app.models import ErrorResponse

# === Configuración de Logging ===
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        # Opcional: agregar file handler
        # logging.FileHandler('app.log')
    ]
)
logger = logging.getLogger(__name__)

# === Crear aplicación FastAPI ===
app = FastAPI(
    title="QR Access Control API",
    description="API para generación y exportación de códigos QR para control de accesos a eventos",
    version="1.0.0",
    docs_url="/docs",  # Swagger UI
    redoc_url="/redoc",  # ReDoc
    openapi_url="/openapi.json"
)

# === Configurar CORS ===
# Permite comunicación entre frontend (Next.js en 3000) y backend (FastAPI en 8000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:8000",
        "https://localhost:3000",
        # En producción, reemplazar con dominio real
        # "https://tuapp.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger.info("CORS middleware configured")

# === Registrar Routers ===
# Los routers contienen los endpoints organizados por funcionalidad
app.include_router(qr.router, prefix=settings.api_prefix)
app.include_router(export.router, prefix=settings.api_prefix)

logger.info("Routers registered: /qr, /export")

# === Endpoints Raíz ===

@app.get("/")
async def root():
    """
    Endpoint raíz de la API.

    Retorna información básica sobre la API y links útiles.
    """
    return {
        "name": "QR Access Control API",
        "version": "1.0.0",
        "status": "running",
        "timestamp": datetime.now().isoformat(),
        "docs": "/docs",
        "redoc": "/redoc",
        "endpoints": {
            "qr": f"{settings.api_prefix}/qr",
            "export": f"{settings.api_prefix}/export",
            "docs": "/docs",
            "openapi": "/openapi.json"
        }
    }


@app.get("/health")
async def health_check():
    """
    Health check endpoint.

    Usado por load balancers y monitoring para verificar
    que la aplicación esté activa y funcionando.

    **Retorna:**
    ```json
    {
        "status": "healthy",
        "timestamp": "2024-01-15T10:30:00.123456"
    }
    ```
    """
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "debug": settings.debug
    }


# === Manejo Global de Errores ===

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """
    Manejador global para excepciones HTTP.

    Retorna errores en formato consistente.
    """
    logger.warning(f"HTTP Exception: {exc.status_code} - {exc.detail}")

    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            error=exc.__class__.__name__,
            message=exc.detail,
            status_code=exc.status_code
        ).dict()
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    """
    Manejador global para excepciones no esperadas.

    Log completo y respuesta genérica para seguridad.
    """
    logger.error(f"Unhandled exception: {str(exc)}", exc_info=True)

    # En desarrollo, retornar detalle; en producción, genérico
    detail = str(exc) if settings.debug else "Internal server error"

    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            error="InternalServerError",
            message=detail,
            status_code=500
        ).dict()
    )


# === Eventos del Ciclo de Vida ===

@app.on_event("startup")
async def startup_event():
    """
    Ejecutado cuando la aplicación inicia.

    Útil para:
    - Conectar a bases de datos
    - Cargar configuración
    - Inicializar servicios
    """
    logger.info("=" * 50)
    logger.info("FastAPI Application Starting")
    logger.info("=" * 50)
    logger.info(f"Debug mode: {settings.debug}")
    logger.info(f"Host: {settings.host}:{settings.port}")
    logger.info(f"API Prefix: {settings.api_prefix}")
    logger.info(f"Supabase URL: {settings.supabase_url}")
    logger.info(f"QR Size: {settings.qr_size}px, Margin: {settings.qr_margin}, EC: {settings.qr_error_correction}")
    logger.info(f"Max Export Size: {settings.max_export_size}")
    logger.info("=" * 50)


@app.on_event("shutdown")
async def shutdown_event():
    """
    Ejecutado cuando la aplicación se detiene.

    Útil para:
    - Cerrar conexiones a BD
    - Limpiar recursos
    - Logs finales
    """
    logger.info("=" * 50)
    logger.info("FastAPI Application Shutting Down")
    logger.info("=" * 50)


# === Punto de Entrada ===

if __name__ == "__main__":
    import uvicorn

    logger.info(f"Starting server: {settings.host}:{settings.port}")

    # Ejecutar con uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        log_level="info"
    )
