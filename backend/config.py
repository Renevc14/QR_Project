"""
Configuración centralizada de la aplicación FastAPI.

Este módulo maneja todas las variables de entorno y configuración
necesaria para la aplicación. Utiliza Pydantic Settings para validar
y parsear los valores.
"""

from pydantic_settings import BaseSettings
from typing import Literal


class Settings(BaseSettings):
    """
    Configuración de la aplicación FastAPI.

    Las variables se cargan desde el archivo .env y pueden ser
    sobrescritas por variables de entorno del sistema.
    """

    # === FastAPI Settings ===
    debug: bool = True
    host: str = "localhost"
    port: int = 8000
    api_prefix: str = "/api"

    # === Supabase Settings ===
    supabase_url: str
    supabase_key: str
    supabase_service_key: str

    # === QR Settings ===
    qr_size: int = 300  # Tamaño en píxeles
    qr_margin: int = 2  # Margen alrededor del QR
    qr_error_correction: Literal["L", "M", "Q", "H"] = "H"  # Nivel de corrección de errores

    # === Export Settings ===
    export_temp_dir: str = "/tmp/qr_exports"
    max_export_size: int = 100  # Máximo número de QRs en una exportación

    class Config:
        env_file = ".env"
        case_sensitive = False


# Instancia global de configuración
settings = Settings()
