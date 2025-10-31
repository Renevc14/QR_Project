"""
Rutas de la API para operaciones de códigos QR.

Este módulo define los endpoints para:
- Obtener imágenes QR individuales (PNG/SVG)
- Generar QR desde string
- Obtener información técnica del QR
"""

from fastapi import APIRouter, HTTPException, Query, Path
from fastapi.responses import Response
import logging

from app.models import QRRequest, QRResponse
from app.services.qr_service import QRService
from config import settings

# Crear router
router = APIRouter(prefix="/qr", tags=["QR"])

# Instancia del servicio
qr_service = QRService(
    size=settings.qr_size,
    margin=settings.qr_margin,
    error_correction=settings.qr_error_correction
)

logger = logging.getLogger(__name__)


@router.get("/{qr_code}", responses={200: {"content": {"image/png": {}}}})
async def get_qr_image(
    qr_code: str = Path(..., min_length=1, max_length=100, description="Código QR a convertir"),
    format: str = Query("png", regex="^(png|svg)$", description="Formato de salida"),
    size: int = Query(settings.qr_size, ge=100, le=1000, description="Tamaño en píxeles")
):
    """
    Obtiene la imagen de un código QR.

    Esta ruta genera una imagen a partir de un código QR string.
    Las imágenes se cachean automáticamente para mejor performance.

    **Parámetros:**
    - `qr_code`: Código QR (ej: "QR-ABC123XYZ789")
    - `format`: png o svg
    - `size`: Tamaño en píxeles (100-1000)

    **Retorna:**
    - PNG: `image/png` bytes
    - SVG: `image/svg+xml` string

    **Ejemplos:**
    ```
    GET /api/qr/QR-ABC123XYZ789?format=png&size=300
    GET /api/qr/QR-ABC123XYZ789?format=svg
    ```

    **Códigos de error:**
    - 400: Código QR inválido o vacío
    - 500: Error en la generación
    """
    try:
        if format.lower() == 'svg':
            # Generar SVG
            svg_content = qr_service.qr_to_svg(qr_code)
            return Response(content=svg_content, media_type="image/svg+xml")
        else:
            # Generar PNG
            png_bytes = qr_service.qr_to_png(qr_code, size=size)
            return Response(content=png_bytes, media_type="image/png")

    except ValueError as e:
        logger.warning(f"Invalid QR code: {qr_code} - {str(e)}")
        raise HTTPException(status_code=400, detail=f"Invalid QR code: {str(e)}")
    except Exception as e:
        logger.error(f"Error generating QR image: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating QR image")


@router.post("/generate")
async def generate_qr(request: QRRequest) -> QRResponse:
    """
    Genera un código QR a partir de un string.

    Este endpoint valida y procesa un string para generar un código QR.
    Útil para verificar si un string es válido antes de usarlo.

    **Body:**
    ```json
    {
        "qr_code": "QR-ABC123XYZ789",
        "size": 300,
        "format": "png"
    }
    ```

    **Retorna:**
    ```json
    {
        "success": true,
        "message": "QR generated successfully",
        "data": {
            "qr_code": "QR-ABC123XYZ789",
            "version": 1,
            "error_correction": "H"
        }
    }
    ```

    **Códigos de error:**
    - 400: Datos inválidos
    - 500: Error en la generación
    """
    try:
        # Generar QR
        qr = qr_service.generate_qr(request.qr_code)

        # Obtener información
        info = qr_service.get_qr_info(request.qr_code)

        return QRResponse(
            success=True,
            message="QR generated successfully",
            data={
                "qr_code": request.qr_code,
                "version": info.get('version'),
                "error_correction": info.get('error_correction'),
                "designator": info.get('designator')
            }
        )

    except ValueError as e:
        logger.warning(f"Invalid QR request: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error in generate_qr: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating QR")


@router.get("/info/{qr_code}")
async def get_qr_info(qr_code: str = Path(..., min_length=1, description="Código QR")) -> QRResponse:
    """
    Obtiene información técnica sobre un código QR.

    Proporciona detalles técnicos sobre el QR generado,
    útil para debugging y información del sistema.

    **Retorna:**
    ```json
    {
        "success": true,
        "message": "QR info retrieved",
        "data": {
            "qr_code": "QR-ABC123XYZ789",
            "version": 1,
            "error_correction": "H",
            "mode": "BYTE",
            "eci": null
        }
    }
    ```

    **Ejemplo:**
    ```
    GET /api/qr/info/QR-ABC123XYZ789
    ```
    """
    try:
        info = qr_service.get_qr_info(qr_code)

        if not info:
            raise ValueError("Could not generate QR info")

        return QRResponse(
            success=True,
            message="QR info retrieved",
            data=info
        )

    except ValueError as e:
        logger.warning(f"Invalid QR: {qr_code}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error getting QR info: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving QR info")


@router.post("/clear-cache")
async def clear_qr_cache() -> QRResponse:
    """
    Limpia el cache de QRs generados.

    Útil para liberar memoria o forzar regeneración de QRs.
    Solo debe usarse en development o cuando es necesario.

    **Retorna:**
    ```json
    {
        "success": true,
        "message": "QR cache cleared"
    }
    ```

    **Nota:** Requiere autenticación en producción.
    """
    try:
        qr_service.clear_cache()
        return QRResponse(
            success=True,
            message="QR cache cleared successfully"
        )
    except Exception as e:
        logger.error(f"Error clearing cache: {str(e)}")
        raise HTTPException(status_code=500, detail="Error clearing cache")
