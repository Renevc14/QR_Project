#!/usr/bin/env python
"""
Script de prueba simple para validar la generación de QRs.

Uso:
    python test_qr_generation.py
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from app.services.qr_service import QRService
from config import settings

def print_header(title):
    """Imprime un encabezado bonito."""
    print("\n" + "-" * 60)
    print(f"  {title}")
    print("-" * 60)

def test_basic_qr_generation():
    """Test 1: Generación básica de QR."""
    print_header("TEST 1: Generación Básica de QR")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        qr = qr_service.generate_qr("TEST-QR-001")
        print("[OK] QR generado exitosamente")
        print(f"  Tipo: {type(qr).__name__}")
        print(f"  Libreria: Segno v{sys.modules['segno'].__version__}")
        return True
    except Exception as e:
        print(f"[ERROR] {e}")
        return False

def test_png_generation():
    """Test 2: Generación de PNG."""
    print_header("TEST 2: Generación de Imagen PNG")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        png_bytes = qr_service.qr_to_png("TEST-PNG", size=300)
        print(f"[OK] PNG generado exitosamente")
        print(f"  Tamaño: {len(png_bytes)} bytes")

        # Validar firma PNG
        if png_bytes[:8] == b'\x89PNG\r\n\x1a\n':
            print(f"  Firma PNG: Válida")
        else:
            print(f"  Firma PNG: ¡INVÁLIDA!")
            return False

        return True
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_svg_generation():
    """Test 3: Generación de SVG."""
    print_header("TEST 3: Generación de Imagen SVG")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        svg_content = qr_service.qr_to_svg("TEST-SVG")
        print(f"[OK] SVG generado exitosamente")
        print(f"  Tamaño: {len(svg_content)} bytes")

        # Validar estructura
        if svg_content.startswith("<?xml"):
            print(f"  Estructura: XML válida")
        elif "<svg" in svg_content:
            print(f"  Estructura: Contiene elementos SVG")
        else:
            print(f"  Estructura: Sospechosa, no es SVG valido")
            return False

        return True
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_qr_info():
    """Test 4: Obtener información del QR."""
    print_header("TEST 4: Información Técnica del QR")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        info = qr_service.get_qr_info("TEST-INFO")
        print(f"[OK] Información obtenida:")
        for key, value in info.items():
            print(f"  - {key}: {value}")
        return True
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        import traceback
        traceback.print_exc()
        return False

def test_cache():
    """Test 5: Validar cache en memoria."""
    print_header("TEST 5: Cache en Memoria")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        # Primera generación
        qr1 = qr_service.generate_qr("CACHE-TEST")

        # Segunda generación (debe venir del cache)
        qr2 = qr_service.generate_qr("CACHE-TEST")

        if qr1 is qr2:
            print("[OK] Cache funciona correctamente")
            print("  Mismo objeto en memoria (identity check OK)")
            return True
        else:
            print("[ERROR] Cache no funciona")
            return False
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        return False

def test_long_content():
    """Test 6: QR con contenido largo."""
    print_header("TEST 6: QR con Contenido Largo")

    qr_service = QRService(
        size=settings.qr_size,
        margin=settings.qr_margin,
        error_correction=settings.qr_error_correction
    )

    try:
        long_url = "https://app.example.com/checkin?event_id=550e8400-e29b-41d4-a716-446655440000&guest_id=guest-12345&qr_code=QR-LONG-CODE"

        qr = qr_service.generate_qr(long_url)
        info = qr_service.get_qr_info(long_url)

        print(f"[OK] QR con contenido largo generado")
        print(f"  Versión automática: {info.get('version')}")
        print(f"  Designador: {info.get('designator')}")
        return True
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        import traceback
        traceback.print_exc()
        return False

def main():
    """Ejecuta todos los tests."""
    print("\n")
    print("+" + "=" * 58 + "+")
    print("|  VALIDACION DE GENERACION DE CODIGOS QR              |")
    print("|  Backend FastAPI                                     |")
    print("+" + "=" * 58 + "+")

    print(f"\nConfiguración:")
    print(f"  - Tamaño QR: {settings.qr_size}px")
    print(f"  - Margen: {settings.qr_margin} módulos")
    print(f"  - Corrección de errores: {settings.qr_error_correction}")

    # Ejecutar tests
    tests = [
        ("Generación básica", test_basic_qr_generation),
        ("Generación PNG", test_png_generation),
        ("Generación SVG", test_svg_generation),
        ("Información QR", test_qr_info),
        ("Cache en memoria", test_cache),
        ("Contenido largo", test_long_content),
    ]

    results = []
    for name, test_func in tests:
        try:
            result = test_func()
            results.append((name, result))
        except Exception as e:
            print(f"\n[ERROR] EXCEPCIÓN en {name}: {e}")
            results.append((name, False))

    # Resumen final
    print_header("RESUMEN DE RESULTADOS")

    passed = sum(1 for _, result in results if result)
    total = len(results)

    print(f"\nTests ejecutados: {passed}/{total}")
    for name, result in results:
        status = "[PASS]" if result else "[FAIL]"
        print(f"  {status} - {name}")

    if passed == total:
        print("\n+" + "=" * 58 + "+")
        print("|  TODOS LOS TESTS PASARON - SISTEMA OPERACIONAL  |")
        print("+" + "=" * 58 + "+\n")
        return 0
    else:
        print("\n[ERROR] ALGUNOS TESTS FALLARON\n")
        return 1

if __name__ == "__main__":
    sys.exit(main())
