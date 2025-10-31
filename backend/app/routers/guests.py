"""
Rutas de la API para gestión de invitados.

Este módulo define los endpoints para operaciones CRUD de invitados:
- Obtener lista de invitados
- Obtener invitado por ID o QR
- Crear invitado
- Actualizar invitado
- Eliminar invitado
- Estadísticas de check-in
"""

from fastapi import APIRouter, HTTPException, Query
import logging
from typing import Optional

from app.models import (
    GuestCreate,
    GuestUpdate,
    GuestResponse,
    GuestListResponse,
    CheckinRequest,
    CheckinResponse
)
from app.services.supabase_service import SupabaseService

# Crear router
router = APIRouter(prefix="/guests", tags=["Guests"])

# Instancia del servicio Supabase
supabase_service = SupabaseService()

logger = logging.getLogger(__name__)


@router.get("", response_model=GuestListResponse)
async def get_guests(
    event_id: Optional[str] = Query(None, description="Filtrar por ID de evento")
):
    """
    Obtiene lista de invitados.

    **Parámetros:**
    - `event_id` (opcional): Filtrar por evento específico

    **Retorna:**
    ```json
    {
        "success": true,
        "data": [
            {
                "id": "guest-1",
                "name": "Juan Pérez",
                "email": "juan@example.com",
                "qr_code": "QR-001",
                "event_id": "event-1",
                "checked_in": true,
                "checked_in_at": "2025-10-23T14:30:00",
                "created_at": "2025-10-23T10:00:00",
                "updated_at": "2025-10-23T14:30:00"
            },
            ...
        ],
        "total": 50
    }
    ```

    **Ejemplos:**
    ```
    GET /api/guests                        # Todos los invitados
    GET /api/guests?event_id=event-123    # Invitados de un evento
    ```
    """
    try:
        logger.info(
            f"Getting guests{f' for event {event_id}' if event_id else ''}"
        )

        guests = await supabase_service.get_guests(event_id)

        return GuestListResponse(
            success=True,
            data=guests,
            total=len(guests)
        )

    except Exception as e:
        logger.error(f"Error getting guests: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving guests")


@router.get("/{guest_id}", response_model=GuestResponse)
async def get_guest(guest_id: str):
    """
    Obtiene información de un invitado específico.

    **Parámetros:**
    - `guest_id`: ID del invitado

    **Retorna:**
    ```json
    {
        "id": "guest-1",
        "name": "Juan Pérez",
        "email": "juan@example.com",
        "qr_code": "QR-001",
        "event_id": "event-1",
        "checked_in": true,
        "checked_in_at": "2025-10-23T14:30:00",
        "created_at": "2025-10-23T10:00:00",
        "updated_at": "2025-10-23T14:30:00"
    }
    ```

    **Ejemplo:**
    ```
    GET /api/guests/guest-123
    ```
    """
    try:
        logger.debug(f"Getting guest: {guest_id}")

        guest = await supabase_service.get_guest_by_id(guest_id)

        if not guest:
            raise HTTPException(status_code=404, detail="Guest not found")

        return GuestResponse(**guest)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting guest {guest_id}: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving guest")


@router.post("", response_model=GuestResponse, status_code=201)
async def create_guest(request: GuestCreate):
    """
    Crea un nuevo invitado.

    **Body:**
    ```json
    {
        "name": "Juan Pérez",
        "email": "juan@example.com",
        "event_id": "event-1",
        "qr_code": "QR-001"  # Opcional
    }
    ```

    **Retorna:**
    ```json
    {
        "id": "guest-1",
        "name": "Juan Pérez",
        "email": "juan@example.com",
        "qr_code": "QR-001",
        "event_id": "event-1",
        "checked_in": false,
        "checked_in_at": null,
        "created_at": "2025-10-23T10:00:00",
        "updated_at": "2025-10-23T10:00:00"
    }
    ```

    **Validaciones:**
    - Nombre: 1-100 caracteres
    - Email: Formato válido
    - event_id: Requerido
    - qr_code: Opcional (máx 100 caracteres)

    **Códigos de error:**
    - 400: Datos inválidos
    - 500: Error en la creación
    """
    try:
        logger.info(f"Creating guest: {request.name}")

        guest = await supabase_service.create_guest(
            name=request.name,
            email=request.email,
            event_id=request.event_id,
            qr_code=request.qr_code
        )

        return GuestResponse(**guest)

    except ValueError as e:
        logger.warning(f"Validation error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating guest: {str(e)}")
        raise HTTPException(status_code=500, detail="Error creating guest")


@router.put("/{guest_id}", response_model=GuestResponse)
async def update_guest(
    guest_id: str,
    request: GuestUpdate
):
    """
    Actualiza información de un invitado.

    **Parámetros:**
    - `guest_id`: ID del invitado

    **Body:**
    ```json
    {
        "name": "Juan Carlos Pérez",
        "email": "juancarlos@example.com"
    }
    ```

    **Retorna:**
    ```json
    {
        "id": "guest-1",
        "name": "Juan Carlos Pérez",
        "email": "juancarlos@example.com",
        ...
    }
    ```

    **Nota:** Solo se actualiza los campos proporcionados.

    **Códigos de error:**
    - 400: Datos inválidos
    - 404: Invitado no encontrado
    - 500: Error en la actualización
    """
    try:
        logger.info(f"Updating guest: {guest_id}")

        # Verificar que existe
        existing_guest = await supabase_service.get_guest_by_id(guest_id)
        if not existing_guest:
            raise HTTPException(status_code=404, detail="Guest not found")

        # Actualizar
        updated_guest = await supabase_service.update_guest(
            guest_id=guest_id,
            name=request.name,
            email=request.email
        )

        return GuestResponse(**updated_guest)

    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Validation error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating guest: {str(e)}")
        raise HTTPException(status_code=500, detail="Error updating guest")


@router.delete("/{guest_id}", status_code=204)
async def delete_guest(guest_id: str):
    """
    Elimina un invitado.

    **Parámetros:**
    - `guest_id`: ID del invitado

    **Retorna:**
    - 204 No Content (éxito)

    **Códigos de error:**
    - 404: Invitado no encontrado
    - 500: Error en la eliminación

    **Nota:** Esta operación es irreversible.

    **Ejemplo:**
    ```
    DELETE /api/guests/guest-123
    ```
    """
    try:
        logger.info(f"Deleting guest: {guest_id}")

        # Verificar que existe
        existing_guest = await supabase_service.get_guest_by_id(guest_id)
        if not existing_guest:
            raise HTTPException(status_code=404, detail="Guest not found")

        # Eliminar
        await supabase_service.delete_guest(guest_id)

        logger.info(f"Guest deleted: {guest_id}")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting guest: {str(e)}")
        raise HTTPException(status_code=500, detail="Error deleting guest")


@router.post("/checkin", response_model=CheckinResponse)
async def checkin(request: CheckinRequest):
    """
    Marca un invitado como presente (check-in).

    Se utiliza cuando se escanea un código QR en el evento.

    **Body:**
    ```json
    {
        "qr_code": "QR-001",
        "event_id": "event-1"  # Opcional pero recomendado
    }
    ```

    **Retorna:**
    ```json
    {
        "success": true,
        "message": "Guest checked in successfully",
        "guest": {
            "id": "guest-1",
            "name": "Juan Pérez",
            "email": "juan@example.com",
            "qr_code": "QR-001",
            "event_id": "event-1",
            "checked_in": true,
            "checked_in_at": "2025-10-23T14:30:00",
            "created_at": "2025-10-23T10:00:00",
            "updated_at": "2025-10-23T14:30:00"
        }
    }
    ```

    **Validaciones:**
    - qr_code: Requerido y debe existir
    - event_id: Opcional

    **Códigos de error:**
    - 400: Datos inválidos o QR no existe
    - 500: Error en el check-in

    **Ejemplo:**
    ```
    POST /api/guests/checkin
    Content-Type: application/json

    {
        "qr_code": "QR-001"
    }
    ```
    """
    try:
        logger.info(f"Check-in attempt for QR: {request.qr_code}")

        updated_guest = await supabase_service.mark_checked_in(request.qr_code)

        return CheckinResponse(
            success=True,
            message=f"Guest '{updated_guest.get('name')}' checked in successfully",
            guest=GuestResponse(**updated_guest)
        )

    except ValueError as e:
        logger.warning(f"Invalid check-in: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error in check-in: {str(e)}")
        raise HTTPException(status_code=500, detail="Error during check-in")


@router.get("/checkin/stats/{event_id}")
async def get_checkin_stats(event_id: str):
    """
    Obtiene estadísticas de check-in para un evento.

    **Parámetros:**
    - `event_id`: ID del evento

    **Retorna:**
    ```json
    {
        "total": 50,
        "checked_in": 35,
        "pending": 15,
        "percentage": 70.0
    }
    ```

    **Ejemplo:**
    ```
    GET /api/guests/checkin/stats/event-123
    ```
    """
    try:
        logger.info(f"Getting check-in stats for event: {event_id}")

        stats = await supabase_service.get_checkin_stats(event_id)

        return {
            "success": True,
            "data": stats
        }

    except Exception as e:
        logger.error(f"Error getting check-in stats: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving statistics")
