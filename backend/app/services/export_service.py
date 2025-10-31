"""
Servicio de exportación de códigos QR.

Este módulo maneja la exportación de QRs a diferentes formatos
(PDF, ZIP, CSV) con una estructura clara y reutilizable.
"""

import io
import csv
import zipfile
from typing import List, Optional
from datetime import datetime
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
import logging

from .qr_service import QRService

logger = logging.getLogger(__name__)


class ExportService:
    """
    Servicio para exportar códigos QR en diferentes formatos.

    Maneja la creación de PDFs, ZIPs y CSVs con QRs y metadatos.
    Diseñado para ser flexible y fácil de extender.
    """

    def __init__(self, qr_service: QRService):
        """
        Inicializa el servicio de exportación.

        Args:
            qr_service (QRService): Instancia del servicio QR
        """
        self.qr_service = qr_service
        logger.info("ExportService initialized")

    def export_to_pdf(
        self,
        qr_codes: List[str],
        title: str = "Control de Accesos - Códigos QR",
        include_metadata: bool = True,
        page_size=letter
    ) -> bytes:
        """
        Exporta un conjunto de QRs a un documento PDF.

        Genera un PDF profesional con:
        - Título y fecha
        - Tabla con código QR (como imagen) e información
        - Numeración automática
        - Estilos profesionales

        Args:
            qr_codes (List[str]): Lista de códigos QR
            title (str): Título del documento
            include_metadata (bool): Incluir fecha, cantidad, etc.
            page_size: Tamaño de página (letter o A4)

        Returns:
            bytes: PDF generado como bytes

        Raises:
            ValueError: Si hay error en la generación
        """
        try:
            # Crear buffer en memoria
            pdf_buffer = io.BytesIO()

            # Crear documento PDF
            doc = SimpleDocTemplate(
                pdf_buffer,
                pagesize=page_size,
                rightMargin=0.5*inch,
                leftMargin=0.5*inch,
                topMargin=0.75*inch,
                bottomMargin=0.75*inch,
                title=title
            )

            # Estilos
            styles = getSampleStyleSheet()
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=styles['Heading1'],
                fontSize=24,
                textColor=colors.HexColor('#1a1a1a'),
                spaceAfter=12,
                alignment=TA_CENTER
            )

            # Elementos del documento
            elements = []

            # Título
            elements.append(Paragraph(title, title_style))

            # Metadata
            if include_metadata:
                metadata_text = f"Generado: {datetime.now().strftime('%d/%m/%Y %H:%M')} | Total QRs: {len(qr_codes)}"
                elements.append(Paragraph(metadata_text, styles['Normal']))
                elements.append(Spacer(1, 0.3*inch))

            # Tabla de QRs
            table_data = [
                ['#', 'Código QR', 'Imagen']  # Header
            ]

            for idx, qr_code in enumerate(qr_codes, 1):
                try:
                    # Generar imagen QR
                    qr_png = self.qr_service.qr_to_png(qr_code, size=100)
                    qr_image_buffer = io.BytesIO(qr_png)

                    # Añadir fila a la tabla
                    table_data.append([
                        str(idx),
                        qr_code,
                        qr_image_buffer  # ReportLab maneja BytesIO
                    ])
                except Exception as e:
                    logger.error(f"Error adding QR {qr_code} to PDF: {str(e)}")
                    table_data.append([str(idx), qr_code, "Error"])

            # Crear tabla
            table = Table(table_data, colWidths=[0.5*inch, 2*inch, 2*inch])
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f0f0f0')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f9f9f9')]),
            ]))

            elements.append(table)

            # Construir PDF
            doc.build(elements)

            pdf_buffer.seek(0)
            logger.info(f"PDF generated with {len(qr_codes)} QRs")
            return pdf_buffer.getvalue()

        except Exception as e:
            logger.error(f"Error generating PDF: {str(e)}")
            raise

    def export_to_zip(
        self,
        qr_codes: List[str],
        format: str = 'png',
        event_id: str = 'event'
    ) -> bytes:
        """
        Exporta QRs como archivo ZIP con múltiples imágenes.

        Crea un ZIP con:
        - Imágenes individuales de cada QR
        - Archivo CSV con metadata

        Args:
            qr_codes (List[str]): Lista de códigos QR
            format (str): Formato de imagen ('png' o 'svg')
            event_id (str): ID del evento (para nombrar archivo)

        Returns:
            bytes: ZIP file como bytes

        Raises:
            ValueError: Si hay error en la generación
        """
        try:
            # Crear ZIP en memoria
            zip_buffer = io.BytesIO()

            with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                # Agregar imágenes
                for idx, qr_code in enumerate(qr_codes, 1):
                    try:
                        if format.lower() == 'svg':
                            svg_content = self.qr_service.qr_to_svg(qr_code)
                            filename = f"qr_{idx:03d}_{qr_code}.svg"
                            zip_file.writestr(filename, svg_content)
                        else:
                            png_bytes = self.qr_service.qr_to_png(qr_code)
                            filename = f"qr_{idx:03d}_{qr_code}.png"
                            zip_file.writestr(filename, png_bytes)

                        logger.debug(f"Added {filename} to ZIP")
                    except Exception as e:
                        logger.error(f"Error adding QR {qr_code} to ZIP: {str(e)}")

                # Agregar CSV con metadata
                csv_buffer = io.StringIO()
                csv_writer = csv.writer(csv_buffer)
                csv_writer.writerow(['Número', 'Código QR', 'Fecha Generación', 'Evento'])
                for idx, qr_code in enumerate(qr_codes, 1):
                    csv_writer.writerow([
                        idx,
                        qr_code,
                        datetime.now().isoformat(),
                        event_id
                    ])

                zip_file.writestr('metadata.csv', csv_buffer.getvalue())

            zip_buffer.seek(0)
            logger.info(f"ZIP generated with {len(qr_codes)} QRs")
            return zip_buffer.getvalue()

        except Exception as e:
            logger.error(f"Error generating ZIP: {str(e)}")
            raise

    def export_to_csv(
        self,
        qr_codes: List[str],
        event_id: str = None,
        event_name: str = None
    ) -> bytes:
        """
        Exporta QRs como archivo CSV.

        Genera un CSV con:
        - Número secuencial
        - Código QR
        - Información del evento
        - Fecha de generación

        Args:
            qr_codes (List[str]): Lista de códigos QR
            event_id (str): ID del evento
            event_name (str): Nombre del evento

        Returns:
            bytes: CSV como bytes
        """
        try:
            csv_buffer = io.StringIO()
            csv_writer = csv.writer(csv_buffer)

            # Header
            csv_writer.writerow([
                'Número',
                'Código QR',
                'Evento ID',
                'Nombre Evento',
                'Fecha Generación',
                'URL Check-in'
            ])

            # Datos
            for idx, qr_code in enumerate(qr_codes, 1):
                csv_writer.writerow([
                    idx,
                    qr_code,
                    event_id or 'N/A',
                    event_name or 'N/A',
                    datetime.now().isoformat(),
                    f"https://tuapp.com/checkin?qr={qr_code}"
                ])

            logger.info(f"CSV generated with {len(qr_codes)} QRs")
            return csv_buffer.getvalue().encode('utf-8')

        except Exception as e:
            logger.error(f"Error generating CSV: {str(e)}")
            raise
