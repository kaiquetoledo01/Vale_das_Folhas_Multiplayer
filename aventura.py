"""Dados compartilhados de contorno, expedições e progressão."""

import json
import math
import random
from pathlib import Path


ROOT = Path(__file__).resolve().parent
MAP_SCALE = 1.70


def distance_to_edge(world, x, z):
    """Distância assinada aproximada à borda, negativa dentro da área."""
    scale = world.get("scale", 1)
    x, z = x / scale, z / scale
    bounds = world["bounds"]
    corner, rough, phase, bend = world["edge"]
    axis_x = abs(x - bend * math.sin(z * .17 + phase)) - bounds["x"] / scale + corner
    axis_z = abs(z) - bounds["z"] / scale + corner
    round_distance = math.hypot(max(axis_x, 0), max(axis_z, 0)) + min(max(axis_x, axis_z), 0) - corner
    return scale * (round_distance + rough * math.sin(x * .28 + phase) * math.cos(z * .24 - phase))


def free_point(world, x, z, radius):
    return distance_to_edge(world, x, z) < -radius and all(
        math.hypot(x - o["x"], z - o["z"]) >= radius + o["r"] for o in world["obs"]
    )


def settle(world, x, z, radius=.42):
    if free_point(world, x, z, radius):
        return {"x": x, "z": z}
    for ring in range(1, 23):
        for angle in range(24):
            a = angle * math.tau / 24
            nx, nz = x + math.cos(a) * ring * .45, z + math.sin(a) * ring * .45
            if free_point(world, nx, nz, radius):
                return {"x": round(nx, 5), "z": round(nz, 5)}
    raise ValueError(f"Não foi possível achar posição perto de ({x}, {z})")


def expedition(data, name, details):
    parent = details["origem"]
    region = details["regiao"]
    level = details["nivel"]
    bx, bz = details["limites"]
    px, pz = details["entrada"]
    guardian, title, form, pattern = details["guardiao"]
    parent_map = data["maps"][parent]
    parent_map["exit"] = {"to": name, **settle(parent_map, 3.6, -parent_map["bounds"]["z"] + 3.0, .72)}
    data["types"][guardian] = data["types"][form] | {
        "name": title, "form": form, "tint": details["cor"], "pattern": pattern,
        "hp": round(data["types"][form]["hp"] * .91), "wind": 1.16, "cd": 2.18,
        "xp": 275 + level * 29, "gold": 110 + level * 15,
    }
    world = {
        "bounds": {"x": bx, "z": bz},
        "edge": data["contornos"][name],
        "obs": [{"x": x, "z": z, "r": radius} for x, z, radius in details["pilares"]],
        "portal": {"x": px, "z": pz},
        "spawn": {"x": px, "z": pz - 2.3},
    }
    rosters = []
    groups = [
        [(-5.6, 7.5), (4.9, 6.4), (-1.9, 3.2), (3.25, 2.9)],
        [(1.1, -6.5), (-4.8, -8.2), (6.6, -8.9), (-7.8, -3.3), (7.5, -3.6)],
    ]
    for round_number, (roster, spots) in enumerate(zip(details["inimigos"], groups, strict=True)):
        if len(roster) != len(spots):
            raise ValueError(f"Encontro incompleto em {name}")
        rosters.append([
            {"type": kind, "level": level + round_number, **settle(world, x + px * .26, z)}
            for kind, (x, z) in zip(roster, spots, strict=True)
        ])
    world["monsters"], world["secondWave"] = rosters
    world["bossSpawn"] = settle(world, -px * .48, -bz + 5.8, .64)
    data["maps"][name] = world
    data["dgInfo"][name] = {
        "name": details["nome"], "level": level, "boss": guardian,
        "guards": len(rosters[0]), "region": region, "set": data["regions"][region]["set"],
        "requires": parent, "expedition": True, "relic": details["reliquia"],
        "rooms": details["salas"], "theme": details["tema"], "accent": details["cor"],
    }


def enlarge_map(name, world, region):
    world["scale"] = MAP_SCALE
    for axis in ("x", "z"):
        world["bounds"][axis] = round(world["bounds"][axis] * MAP_SCALE, 4)
    points = [world[k] for k in ("portal", "spawn", "bossSpawn", "exit", "camp") if k in world]
    points += world["obs"] + world["monsters"] + world.get("secondWave", [])
    for point in points:
        point["x"] = round(point["x"] * MAP_SCALE, 5)
        point["z"] = round(point["z"] * MAP_SCALE, 5)
    if name in {"swamp", "desert", "volcano", "sky"}:
        for obstacle in world["obs"]:
            obstacle["r"] *= MAP_SCALE
    if not region:
        return
    monsters = world["monsters"]
    target = round(len(monsters) * 2.15)
    rng = random.Random(name + "-territorios")
    bounds = world["bounds"]
    protected = [world["spawn"], world["portal"]] + ([world["camp"]] if "camp" in world else [])
    for _ in range(2200):
        if len(monsters) >= target:
            break
        x = round(rng.uniform(-bounds["x"], bounds["x"]), 4)
        z = round(rng.uniform(-bounds["z"], bounds["z"]), 4)
        if (
            not free_point(world, x, z, .62)
            or any(math.hypot(x - p["x"], z - p["z"]) < 6 for p in protected)
            or any(math.hypot(x - p["x"], z - p["z"]) < 3.1 for p in monsters)
        ):
            continue
        monsters.append({"type": rng.choice(region["mob"]), "x": x, "z": z,
                         "level": rng.randint(region["min"], region["max"])})


def load_world():
    data = json.loads((ROOT / "world.json").read_text(encoding="utf-8"))
    extras = json.loads((ROOT / "aventura.json").read_text(encoding="utf-8"))
    data.update(extras)
    for name, world in data["maps"].items():
        world["edge"] = extras["contornos"][name]
        portal_z = world["portal"]["z"]
        x, z = {"forest": (-14, 9), "village": (0, 0)}.get(
            name, (0, 11 if name in data["dgInfo"] else portal_z - 3.5)
        )
        world["spawn"] = settle(world, x, z)
        if name in data["dgInfo"]:
            desc = data["dgInfo"][name]
            world["bossSpawn"] = settle(world, 0, -7 if desc.get("region") else -12, .55)
        for monster in world["monsters"]:
            monster.update(settle(world, monster["x"], monster["z"]))
    for name, entry in extras["expedicoes"].items():
        expedition(data, name, entry)
    data["maps"]["forest"]["camp"] = {"x": -17, "z": 11}
    for name, world in data["maps"].items():
        enlarge_map(name, world, data["regions"].get(name))
    bosses = {d["boss"] for d in data["dgInfo"].values()}
    for name, stats in data["types"].items():
        if name == "dummy":
            continue
        balance = extras["combate"]["chefes" if name in bosses else "criaturas"]
        for attr, multiplier in balance.items():
            stats[attr] = round(stats[attr] * multiplier, 3)
    return data
