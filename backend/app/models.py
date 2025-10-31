"""
Modelos de datos para la aplicación.

Este módulo define las estructuras de datos que se usan en la API
utilizando Pydantic para validación automática.
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime


class QRRequest(BaseModel):
    """
    Modelo para solicitud de generación de QR.

    Atributos:
        qr_code (str): Código QR a convertir en imagen
        size (int, optional): Tamaño en píxeles (default: 300)
        format (str): Formato de salida ('png' o 'svg')
    """
    qr_code: str = Field(..., min_length=1, max_length=100)
    size: Optional[int] = Field(300, ge=100, le=1000)
    format: str = Field("png", pattern="^(png|svg)$")

    @validator('qr_code')
    def qr_code_must_not_be_empty(cls, v):
        if not v.strip():
            raise ValueError('QR code cannot be empty')
        return v.strip()


class ExportPDFRequest(BaseModel):
    """
    Modelo para solicitud de exportación a PDF.

    Atributos:
        event_id (str): ID del evento
        qr_codes (List[str]): Códigos QR a incluir
        title (str, optional): Título del documento
        include_metadata (bool): Incluir información del evento
    """
    event_id: str = Field(..., min_length=1)
    qr_codes: List[str] = Field(..., min_items=1, max_items=100)
    title: Optional[str] = Field(None, max_length=100)
    include_metadata: bool = True


class ExportZIPRequest(BaseModel):
    """
    Modelo para solicitud de exportación a ZIP.

    Atributos:
        event_id (str): ID del evento
        qr_codes (List[str]): Códigos QR a incluir
        format (str): Formato de las imágenes ('png' o 'svg')
    """
    event_id: str = Field(..., min_length=1)
    qr_codes: List[str] = Field(..., min_items=1, max_items=100)
    format: str = Field("png", pattern="^(png|svg)$")


class ExportCSVRequest(BaseModel):
    """
    Modelo para solicitud de exportación a CSV.

    Atributos:
        event_id (str): ID del evento
    """
    event_id: str = Field(..., min_length=1)


class QRResponse(BaseModel):
    """
    Respuesta estándar para operaciones de QR.

    Atributos:
        success (bool): Indica si la operación fue exitosa
        message (str): Mensaje descriptivo
        data (dict, optional): Datos adicionales
    """
    success: bool
    message: str
    data: Optional[dict] = None


class ErrorResponse(BaseModel):
    """
    Respuesta estándar para errores.

    Atributos:
        error (str): Tipo de error
        message (str): Descripción del error
        status_code (int): Código HTTP
    """
    error: str
    message: str
    status_code: int


# ===== Modelos para Invitados =====

class GuestBase(BaseModel):
    """
    Modelo base para invitados.

    Atributos:
        name (str): Nombre del invitado
        email (str): Email del invitado
        event_id (str): ID del evento
        qr_code (str, optional): Código QR (se genera si no se proporciona)
    """
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
    event_id: str = Field(..., min_length=1)
    qr_code: Optional[str] = Field(None, max_length=100)


class GuestCreate(BaseModel):
    """Modelo para crear un nuevo invitado."""
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
    event_id: str = Field(..., min_length=1)
    qr_code: Optional[str] = Field(None, max_length=100)


class GuestUpdate(BaseModel):
    """
    Modelo para actualizar un invitado.

    Solo permite actualizar ciertos campos.
    """
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[str] = Field(
        None,
        pattern=r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
    )


class GuestResponse(GuestBase):
    """
    Respuesta con datos del invitado.

    Incluye metadatos como timestamps y estado de check-in.
    """
    id: str
    checked_in: bool = False
    checked_in_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CheckinRequest(BaseModel):
    """
    Modelo para solicitud de check-in.

    Atributos:
        qr_code (str): Código QR escaneado
        event_id (str): ID del evento
    """
    qr_code: str = Field(..., min_length=1, max_length=100)
    event_id: Optional[str] = Field(None, min_length=1)


class CheckinResponse(BaseModel):
    """
    Respuesta de check-in.

    Atributos:
        success (bool): Indica si el check-in fue exitoso
        message (str): Mensaje descriptivo
        guest (GuestResponse): Datos del invitado actualizado
    """
    success: bool
    message: str
    guest: Optional[GuestResponse] = None


class GuestListResponse(BaseModel):
    """
    Respuesta con lista de invitados.

    Atributos:
        success (bool): Indica si la operación fue exitosa
        data (List[GuestResponse]): Lista de invitados
        total (int): Total de invitados
    """
    success: bool
    data: List[GuestResponse]
    total: int
