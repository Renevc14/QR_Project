"""
Servicio de generación de códigos QR.

Este módulo maneja toda la lógica relacionada con la generación,
renderización y validación de códigos QR usando Segno.
"""

import io
from typing import Tuple
import segno
from PIL import Image
import logging

logger = logging.getLogger(__name__)


class QRService:
    """
    Servicio para generar y manipular códigos QR.

    Utiliza la librería Segno para máxima compatibilidad y opciones
    de personalización. Cachea QRs generados para mejor performance.
    """

    def __init__(self, size: int = 300, margin: int = 2, error_correction: str = "H"):
        """
        Inicializa el servicio de QR.

        Args:
            size (int): Tamaño de la imagen en píxeles
            margin (int): Margen alrededor del QR en módulos
            error_correction (str): Nivel de corrección de errores (L, M, Q, H)
        """
        self.size = size
        self.margin = margin
        self.error_correction = error_correction
        self._qr_cache = {}  # Cache simple en memoria
        logger.info(f"QRService initialized: size={size}, margin={margin}, ec={error_correction}")

    def generate_qr(self, qr_code: str) -> segno.QRCode:
        """
        Genera un código QR a partir de un string.

        Este método cachea los QRs generados para evitar regenerarlos
        innecesariamente. Es útil cuando el mismo QR se solicita múltiples veces.

        Args:
            qr_code (str): String a encodificar en QR

        Returns:
            segno.QRCode: Objeto QR generado

        Raises:
            ValueError: Si el string es inválido o demasiado largo
        """
        # Verificar cache
        if qr_code in self._qr_cache:
            logger.debug(f"QR cache hit for: {qr_code}")
            return self._qr_cache[qr_code]

        try:
            # Generar QR usando Segno
            # error=self.error_correction proporciona corrección de errores
            qr = segno.make(qr_code, error=self.error_correction)

            # Cachear resultado
            self._qr_cache[qr_code] = qr

            logger.info(f"Generated QR for: {qr_code}")
            return qr

        except Exception as e:
            logger.error(f"Error generating QR for '{qr_code}': {str(e)}")
            raise ValueError(f"Invalid QR code data: {str(e)}")

    def qr_to_png(self, qr_code: str, size: int = None) -> bytes:
        """
        Convierte un código QR a imagen PNG.

        El PNG se renderiza con el tamaño especificado y se devuelve
        como bytes listos para servir como imagen o guardar en disco.

        Args:
            qr_code (str): String del código QR
            size (int, optional): Tamaño en píxeles (usa self.size si no se proporciona)

        Returns:
            bytes: PNG image bytes

        Raises:
            ValueError: Si hay error en la generación
        """
        size = size or self.size

        try:
            # Generar QR
            qr = self.generate_qr(qr_code)

            # Convertir a PNG en memoria
            png_buffer = io.BytesIO()
            qr.save(
                png_buffer,
                kind='png',
                scale=size // 29,  # 29 es el tamaño mínimo de un QR versión 1
                border=self.margin
            )

            png_buffer.seek(0)
            return png_buffer.getvalue()

        except Exception as e:
            logger.error(f"Error converting QR to PNG: {str(e)}")
            raise

    def qr_to_svg(self, qr_code: str) -> str:
        """
        Convierte un código QR a imagen SVG.

        SVG es escalable sin pérdida de calidad, ideal para impresión
        y uso web responsivo.

        Args:
            qr_code (str): String del código QR

        Returns:
            str: SVG XML string

        Raises:
            ValueError: Si hay error en la generación
        """
        try:
            # Generar QR
            qr = self.generate_qr(qr_code)

            # Convertir a SVG en memoria
            svg_buffer = io.BytesIO()
            qr.save(
                svg_buffer,
                kind='svg',
                scale=10,
                border=self.margin
            )

            svg_buffer.seek(0)
            return svg_buffer.getvalue().decode('utf-8')

        except Exception as e:
            logger.error(f"Error converting QR to SVG: {str(e)}")
            raise

    def get_qr_info(self, qr_code: str) -> dict:
        """
        Obtiene información técnica sobre un código QR.

        Útil para debugging y información del sistema.

        Args:
            qr_code (str): String del código QR

        Returns:
            dict: Información del QR (versión, modo, etc.)
        """
        try:
            qr = self.generate_qr(qr_code)
            return {
                "version": qr.version,
                "error_correction": qr.error,
                "mode": qr.mode,
                "designator": qr.designator
            }
        except Exception as e:
            logger.error(f"Error getting QR info: {str(e)}")
            return {}

    def clear_cache(self):
        """
        Limpia el cache de QRs generados.

        Útil cuando el memoria se vuelve crítica o para forzar regeneración.
        """
        cache_size = len(self._qr_cache)
        self._qr_cache.clear()
        logger.info(f"QR cache cleared. Removed {cache_size} entries.")
