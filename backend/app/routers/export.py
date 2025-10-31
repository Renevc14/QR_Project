"""
Rutas de la API para exportación de códigos QR.

Este módulo define los endpoints para:
- Exportar QRs a PDF (batch)
- Exportar QRs a ZIP (múltiples imágenes)
- Exportar metadata a CSV
"""

from fastapi import APIRouter, HTTPException, File, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
import logging
from typing import List

from app.models import ExportPDFRequest, ExportZIPRequest, ExportCSVRequest, QRResponse
from app.services.qr_service import QRService
from app.services.export_service import ExportService
from config import settings

# Crear router
router = APIRouter(prefix="/export", tags=["Export"])

# Instancias de servicios
qr_service = QRService(
    size=settings.qr_size,
    margin=settings.qr_margin,
    error_correction=settings.qr_error_correction
)
export_service = ExportService(qr_service)

logger = logging.getLogger(__name__)


@router.post("/pdf")
async def export_pdf(request: ExportPDFRequest):
    """
    Exporta un conjunto de QRs a un documento PDF.

    Genera un PDF profesional con:
    - Imágenes de los QRs
    - Tabla con código y fecha
    - Metadatos del evento (opcional)

    **Body:**
    ```json
    {
        "event_id": "550e8400-e29b-41d4-a716-446655440000",
        "qr_codes": ["QR-ABC123", "QR-DEF456", "QR-GHI789"],
        "title": "Códigos de Acceso - Conferencia 2024",
        "include_metadata": true
    }
    ```

    **Retorna:**
    - PDF binary content (descargable)
    - Nombre: `qr_export_{event_id}_{timestamp}.pdf`

    **Validaciones:**
    - Mínimo 1 QR
    - Máximo 100 QRs (configurable)
    - event_id no vacío

    **Ejemplo:**
    ```
    POST /api/export/pdf
    ```

    **Códigos de error:**
    - 400: Datos inválidos
    - 422: Validación fallida
    - 500: Error en la generación
    """
    try:
        # Validar cantidad de QRs
        if len(request.qr_codes) > settings.max_export_size:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum {settings.max_export_size} QRs allowed per export"
            )

        logger.info(f"Exporting {len(request.qr_codes)} QRs to PDF for event {request.event_id}")

        # Generar PDF
        pdf_bytes = export_service.export_to_pdf(
            qr_codes=request.qr_codes,
            title=request.title or "Control de Accesos - Códigos QR",
            include_metadata=request.include_metadata
        )

        # Generar nombre del archivo
        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"qr_export_{request.event_id}_{timestamp}.pdf"

        logger.info(f"PDF exported successfully: {filename}")

        # Retornar como descarga
        return StreamingResponse(
            iter([pdf_bytes]),
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )

    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid export request: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error exporting to PDF: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating PDF")


@router.post("/zip")
async def export_zip(request: ExportZIPRequest):
    """
    Exporta QRs como un archivo ZIP con imágenes individuales.

    Genera un ZIP que contiene:
    - Imágenes PNG/SVG de cada QR
    - Archivo metadata.csv con información

    **Body:**
    ```json
    {
        "event_id": "550e8400-e29b-41d4-a716-446655440000",
        "qr_codes": ["QR-ABC123", "QR-DEF456"],
        "format": "png"
    }
    ```

    **Estructura del ZIP:**
    ```
    qr_export_[event_id].zip
    ├── qr_001_QR-ABC123.png
    ├── qr_002_QR-DEF456.png
    └── metadata.csv
    ```

    **Retorna:**
    - ZIP binary content (descargable)
    - Nombre: `qr_export_{event_id}_{timestamp}.zip`

    **Parámetros:**
    - `format`: "png" o "svg"

    **Validaciones:**
    - Mínimo 1 QR
    - Máximo 100 QRs
    - Format válido

    **Ejemplo:**
    ```
    POST /api/export/zip
    Content-Type: application/json

    {
        "event_id": "my-event-123",
        "qr_codes": ["QR-001", "QR-002"],
        "format": "png"
    }
    ```
    """
    try:
        # Validar cantidad
        if len(request.qr_codes) > settings.max_export_size:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum {settings.max_export_size} QRs allowed"
            )

        # Validar formato
        if request.format.lower() not in ['png', 'svg']:
            raise ValueError("Format must be 'png' or 'svg'")

        logger.info(f"Exporting {len(request.qr_codes)} QRs to ZIP ({request.format}) for event {request.event_id}")

        # Generar ZIP
        zip_bytes = export_service.export_to_zip(
            qr_codes=request.qr_codes,
            format=request.format,
            event_id=request.event_id
        )

        # Generar nombre
        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"qr_export_{request.event_id}_{timestamp}.zip"

        logger.info(f"ZIP exported successfully: {filename}")

        return StreamingResponse(
            iter([zip_bytes]),
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )

    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid ZIP export request: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error exporting to ZIP: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating ZIP")


@router.post("/csv")
async def export_csv(request: ExportCSVRequest):
    """
    Exporta información de QRs a formato CSV.

    Genera un CSV con:
    - Código QR
    - ID del evento
    - Fecha de generación
    - URL de check-in (generada automáticamente)

    **Body:**
    ```json
    {
        "event_id": "550e8400-e29b-41d4-a716-446655440000"
    }
    ```

    **Columnas CSV:**
    ```
    Número,Código QR,Evento ID,Nombre Evento,Fecha Generación,URL Check-in
    1,QR-ABC123,my-event,Mi Evento,2024-01-15T10:30:00,https://app.com/checkin?qr=QR-ABC123
    ```

    **Retorna:**
    - CSV binary content (descargable)
    - Nombre: `qr_guests_{event_id}_{timestamp}.csv`

    **Nota:**
    Este endpoint espera que ya exista la lista de guests en la BD.
    Los datos se obtienen de Supabase automáticamente.

    **Ejemplo:**
    ```
    POST /api/export/csv
    Content-Type: application/json

    {
        "event_id": "my-event-123"
    }
    ```

    **Mejora futura:**
    Integrar con Supabase para obtener automáticamente los QRs del evento.
    """
    try:
        logger.info(f"Exporting CSV for event {request.event_id}")

        # NOTA: Actualmente esto exporta un CSV vacío
        # Mejora futura: Obtener guests de Supabase
        csv_bytes = export_service.export_to_csv(
            qr_codes=[],  # TODO: Obtener de Supabase
            event_id=request.event_id
        )

        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"qr_guests_{request.event_id}_{timestamp}.csv"

        return StreamingResponse(
            iter([csv_bytes]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )

    except Exception as e:
        logger.error(f"Error exporting to CSV: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating CSV")


@router.post("/batch")
async def export_batch(event_id: str, format: str = "pdf"):
    """
    Exporta todos los QRs de un evento en un formato.

    Endpoint convenience que obtiene todos los QRs de un evento
    y los exporta en el formato especificado.

    **Parámetros:**
    - `event_id`: ID del evento
    - `format`: "pdf", "zip" o "csv"

    **Retorna:**
    - Archivo descargable en formato solicitado

    **Nota:**
    Requiere que Supabase esté configurado correctamente.
    Los guests se obtienen automáticamente.

    **Mejora futura:**
    Implementar integración con Supabase.
    """
    try:
        logger.info(f"Batch export for event {event_id} in format {format}")

        # TODO: Obtener guests de Supabase por event_id
        # qr_codes = await get_guests_from_supabase(event_id)

        raise HTTPException(
            status_code=501,
            detail="Batch export not yet implemented. Use individual endpoints."
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in batch export: {str(e)}")
        raise HTTPException(status_code=500, detail="Error in batch export")
