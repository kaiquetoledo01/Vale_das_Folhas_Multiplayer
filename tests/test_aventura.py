import asyncio
import json
import sys
from pathlib import Path

from aiohttp.test_utils import TestClient, TestServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from aventura import ROOT, distance_to_edge, free_point


def test_maps():
    assert len(server.MAP) == 22
    original = json.loads((ROOT / "world.json").read_text(encoding="utf-8"))["maps"]
    for name, area in server.MAP.items():
        b = area["bounds"]
        old = original[name]["bounds"] if name in original else dict(zip(("x", "z"), server.DATA["expedicoes"][name]["limites"]))
        assert all(b[axis] >= old[axis] * 1.70 - .0001 for axis in ("x", "z")), name
        assert distance_to_edge(area, b["x"] - .2, b["z"] - .2) > 0, name
        for spot in [area["spawn"], *area["monsters"], *area.get("secondWave", [])]:
            assert free_point(area, spot["x"], spot["z"], .32), (name, spot)
        if "exit" in area:
            exit_point = area["exit"]
            assert free_point(area, exit_point["x"], exit_point["z"], .50), name
            assert server.DG[exit_point["to"]]["requires"] == name


async def receive_until(ws, predicate):
    async with asyncio.timeout(5):
        while True:
            packet = await ws.receive_json()
            if predicate(packet):
                return packet


async def test_expedition():
    async with TestClient(TestServer(server.app)) as client:
        ws = await client.ws_connect("/ws")
        await ws.send_json({"type": "join", "cls": "warrior", "room": "VALEROTA", "name": "Guia", "level": 1})
        joined = await ws.receive_json()
        player_id = joined["id"]
        room = server.ROOMS["VALEROTA"]
        p = room["players"][player_id]
        await ws.send_json({"type": "travel", "zone": "rootDepths", "level": 1})
        first = await receive_until(ws, lambda s: s.get("zone") == "rootDepths")
        assert first["wave"] == 1 and first["stage"] == 0 and len(first["monsters"]) == 4
        floor = room["zones"]["rootDepths"]
        for monster in floor["m"]:
            server.damage(room, "rootDepths", monster, p, 100000, "pet")
        second = await receive_until(ws, lambda s: s.get("stage") == 1)
        assert second["wave"] == 1 and len(second["monsters"]) == 5
        for monster in floor["m"]:
            server.damage(room, "rootDepths", monster, p, 100000, "pet")
        guardian = await receive_until(ws, lambda s: s.get("wave") == 2)
        assert [m["type"] for m in guardian["monsters"]] == ["rootWarden"]
        server.damage(room, "rootDepths", floor["m"][0], p, 100000, "pet")
        victory = await receive_until(ws, lambda s: s.get("wave") == 3)
        assert "rootDepths" in p["clears"]
        assert any(e.get("monster", {}).get("type") == "rootWarden" for e in victory["events"] if e["kind"] == "reward")
        await ws.close()


if __name__ == "__main__":
    test_maps()
    asyncio.run(test_expedition())
    print("22 mapas ampliados, acesso no nível 1 e três encontros da expedição verificados.")
