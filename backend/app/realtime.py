"""Gestor de conexiones WebSocket para sincronización en tiempo real."""

import logging
from typing import Dict, Iterable, Set

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class RealtimeManager:
    """Mantiene conexiones WebSocket activas indexadas por `user_id`."""

    def __init__(self) -> None:
        self._connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.setdefault(user_id, set()).add(websocket)
        logger.debug("WS conectado user=%s (total=%d)", user_id, len(self._connections[user_id]))

    def disconnect(self, user_id: str, websocket: WebSocket) -> None:
        sockets = self._connections.get(user_id)
        if not sockets:
            return
        sockets.discard(websocket)
        if not sockets:
            self._connections.pop(user_id, None)

    async def notify_users(
        self,
        user_ids: Iterable[str],
        event_type: str,
        list_id: str = "",
    ) -> None:
        """Envía una notificación ligera a todos los dispositivos conectados de los usuarios."""
        payload = {"type": event_type, "list_id": list_id}
        dead: list[tuple[str, WebSocket]] = []

        for uid in set(user_ids):
            for ws in list(self._connections.get(uid, ())):
                try:
                    await ws.send_json(payload)
                except Exception:
                    dead.append((uid, ws))

        for uid, ws in dead:
            self.disconnect(uid, ws)


realtime_manager = RealtimeManager()
