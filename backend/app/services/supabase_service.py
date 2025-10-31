"""
Servicio de integración con Supabase.

Versión simplificada que usa la API REST de Supabase.
"""

import logging
from typing import List, Optional, Dict, Any
from datetime import datetime
import httpx
from config import settings

logger = logging.getLogger(__name__)


class SupabaseService:
    """
    Servicio para interactuar con Supabase usando REST API.
    """

    def __init__(self):
        """Inicializa el cliente para acceder a Supabase."""
        self.base_url = f"{settings.supabase_url}/rest/v1"
        self.api_key = settings.supabase_service_key
        self.headers = {
            "apikey": self.api_key,
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        logger.info(f"Supabase service initialized")

    # ===== INVITADOS =====

    async def get_guests(self, event_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """Obtiene lista de invitados, opcionalmente filtrados por evento."""
        try:
            url = f"{self.base_url}/guests"
            params = {"order": "created_at.desc"}

            if event_id:
                params["event_id"] = f"eq.{event_id}"

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()
                data = response.json() if response.text else []

            logger.info(f"Retrieved {len(data)} guests")
            return data

        except Exception as e:
            logger.error(f"Error getting guests: {e}")
            return []

    async def get_guest_by_id(self, guest_id: str) -> Optional[Dict[str, Any]]:
        """Obtiene un invitado por ID."""
        try:
            url = f"{self.base_url}/guests"
            params = {"id": f"eq.{guest_id}"}

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()
                data = response.json() if response.text else []

            return data[0] if data else None

        except Exception as e:
            logger.error(f"Error getting guest {guest_id}: {e}")
            return None

    async def get_guest_by_qr_code(self, qr_code: str) -> Optional[Dict[str, Any]]:
        """Obtiene un invitado por código QR."""
        try:
            url = f"{self.base_url}/guests"
            params = {"qr_code": f"eq.{qr_code}"}

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()
                data = response.json() if response.text else []

            return data[0] if data else None

        except Exception as e:
            logger.error(f"Error getting guest by QR {qr_code}: {e}")
            return None

    async def create_guest(
        self,
        name: str,
        email: str,
        event_id: str,
        qr_code: Optional[str] = None
    ) -> Dict[str, Any]:
        """Crea un nuevo invitado."""
        try:
            url = f"{self.base_url}/guests"
            data = {
                'name': name,
                'email': email,
                'event_id': event_id,
                'qr_code': qr_code,
                'checked_in': False,
            }

            async with httpx.AsyncClient() as client:
                response = await client.post(url, headers=self.headers, json=data)
                response.raise_for_status()
                result = response.json() if response.text else []

            logger.info(f"Guest created: {name}")
            return result[0] if result else data

        except Exception as e:
            logger.error(f"Error creating guest: {e}")
            raise

    async def update_guest(
        self,
        guest_id: str,
        name: Optional[str] = None,
        email: Optional[str] = None
    ) -> Dict[str, Any]:
        """Actualiza datos de un invitado."""
        try:
            url = f"{self.base_url}/guests"
            params = {"id": f"eq.{guest_id}"}
            update_data = {}

            if name:
                update_data['name'] = name
            if email:
                update_data['email'] = email

            if not update_data:
                return await self.get_guest_by_id(guest_id)

            async with httpx.AsyncClient() as client:
                response = await client.patch(
                    url, headers=self.headers, params=params, json=update_data
                )
                response.raise_for_status()
                result = response.json() if response.text else []

            logger.info(f"Guest updated: {guest_id}")
            return result[0] if result else update_data

        except Exception as e:
            logger.error(f"Error updating guest {guest_id}: {e}")
            raise

    async def delete_guest(self, guest_id: str) -> bool:
        """Elimina un invitado."""
        try:
            url = f"{self.base_url}/guests"
            params = {"id": f"eq.{guest_id}"}

            async with httpx.AsyncClient() as client:
                response = await client.delete(url, headers=self.headers, params=params)
                response.raise_for_status()

            logger.info(f"Guest deleted: {guest_id}")
            return True

        except Exception as e:
            logger.error(f"Error deleting guest {guest_id}: {e}")
            raise

    # ===== CHECK-IN =====

    async def mark_checked_in(self, qr_code: str) -> Dict[str, Any]:
        """Marca un invitado como presente."""
        try:
            # Obtener guest
            guest = await self.get_guest_by_qr_code(qr_code)

            if not guest:
                raise ValueError(f"No guest found with QR code: {qr_code}")

            # Actualizar
            url = f"{self.base_url}/guests"
            params = {"qr_code": f"eq.{qr_code}"}
            update_data = {
                'checked_in': True,
                'checked_in_at': datetime.now().isoformat()
            }

            async with httpx.AsyncClient() as client:
                response = await client.patch(
                    url, headers=self.headers, params=params, json=update_data
                )
                response.raise_for_status()
                result = response.json() if response.text else []

            logger.info(f"Guest checked in: {qr_code}")
            return result[0] if result else guest

        except ValueError as e:
            logger.warning(f"Validation error in check-in: {e}")
            raise
        except Exception as e:
            logger.error(f"Error marking guest as checked in: {e}")
            raise

    async def get_checkin_stats(self, event_id: str) -> Dict[str, Any]:
        """Obtiene estadísticas de check-in para un evento."""
        try:
            guests = await self.get_guests(event_id)

            total = len(guests)
            checked_in = sum(1 for g in guests if g.get('checked_in', False))
            pending = total - checked_in
            percentage = (checked_in / total * 100) if total > 0 else 0

            stats = {
                'total': total,
                'checked_in': checked_in,
                'pending': pending,
                'percentage': round(percentage, 2)
            }

            logger.info(f"Check-in stats for event {event_id}: {stats}")
            return stats

        except Exception as e:
            logger.error(f"Error getting check-in stats: {e}")
            raise

    # ===== EVENTOS =====

    async def get_event(self, event_id: str) -> Optional[Dict[str, Any]]:
        """Obtiene información de un evento."""
        try:
            url = f"{self.base_url}/events"
            params = {"id": f"eq.{event_id}"}

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()
                data = response.json() if response.text else []

            return data[0] if data else None

        except Exception as e:
            logger.error(f"Error getting event {event_id}: {e}")
            return None

    async def get_events(self) -> List[Dict[str, Any]]:
        """Obtiene lista de todos los eventos."""
        try:
            url = f"{self.base_url}/events"
            params = {"order": "created_at.desc"}

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()
                data = response.json() if response.text else []

            logger.info(f"Retrieved {len(data)} events")
            return data

        except Exception as e:
            logger.error(f"Error getting events: {e}")
            return []

    # ===== UTILIDADES =====

    async def health_check(self) -> bool:
        """Verifica que la conexión con Supabase funciona."""
        try:
            url = f"{self.base_url}/events"
            params = {"limit": "1"}

            async with httpx.AsyncClient() as client:
                response = await client.get(url, headers=self.headers, params=params)
                response.raise_for_status()

            logger.info("Supabase health check: OK")
            return True
        except Exception as e:
            logger.error(f"Supabase health check failed: {e}")
            return False
