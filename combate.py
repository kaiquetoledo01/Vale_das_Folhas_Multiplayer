"""Construção e resolução das áreas de ataque usadas pelos guardiões."""

import math


NAMES = {
    "base": "Golpe do guardião", "ring": "Anel esmagador", "cross": "Cruz de impacto",
    "lanes": "Três investidas", "marks": "Marcas de condenação",
    "pool": "Solo corrompido", "echo": "Onda dupla",
}


def area_hit(area, player):
    x, z = player["x"] - area["x"], player["z"] - area["z"]
    d = math.hypot(x, z)
    if area["shape"] == "ring":
        return area["inner"] <= d <= area["r"]
    a = area.get("a", 0)
    along = x * math.sin(a) + z * math.cos(a)
    if area["shape"] == "line":
        cross = abs(x * math.cos(a) - z * math.sin(a))
        return -.15 <= along <= area["r"] and cross <= area["width"]
    if area["shape"] == "cone":
        return d <= area["r"] and (d < .25 or along / d >= .5)
    return d <= area["r"]


def phase(monster, rules):
    ratio = monster["hp"] / monster["maxHp"]
    return sum(ratio <= threshold for threshold in rules["fases"])


def prepare_boss(monster, target, party, stats, rules):
    stage = phase(monster, rules)
    moves = rules["roteiros"][monster["type"]]
    previous = monster.get("bossPhase", 0)
    cursor = monster.get("bossCursor", 0)
    strikes = monster.get("strikes", 0) + 1
    mode = "base"
    if stage > previous:
        mode = moves[stage - 1]
    elif strikes % (2 if stage else 3) == 0:
        mode = moves[cursor % len(moves)]
        cursor += 1
    mx, mz, px, pz = monster["x"], monster["z"], target["x"], target["z"]
    yaw = math.atan2(px - mx, pz - mz)
    gap = math.hypot(mx - px, mz - pz)

    def area(shape, x, z, r, a=yaw, width=1, inner=0):
        return {"shape": shape, "x": x, "z": z, "a": a, "r": r, "width": width, "inner": inner}

    areas, after = [], None
    if mode == "ring":
        areas = [area("ring", mx, mz, 7.2 + stage * .4, inner=1.9)]
    elif mode == "cross":
        areas = [area("line", mx, mz, 8.9, yaw+i*math.pi/2, .94) for i in range(4)]
    elif mode == "lanes":
        areas = [
            area("line", mx+math.cos(yaw)*d, mz-math.sin(yaw)*d, 9.4, yaw, .74)
            for d in (-2.8, 0, 2.8)
        ]
    elif mode == "marks":
        areas = [area("circle", px, pz, 1.72)]
        for other in party:
            if len(areas) >= 4:
                break
            if math.hypot(other["x"]-mx, other["z"]-mz) <= 18 and all(
                math.hypot(other["x"]-a["x"], other["z"]-a["z"]) >= 2 for a in areas
            ):
                areas.append(area("circle", other["x"], other["z"], 1.72))
        if len(areas) == 1:
            for d in (-2.55, 2.55):
                areas.append(area("circle", px+math.cos(yaw)*d, pz-math.sin(yaw)*d, 1.35))
    elif mode == "pool":
        areas = [area("circle", px, pz, 2.55)]
        after = area("circle", px, pz, 2.5) | {
            "warning": .33, "life": 4.4 + stage * .45, "interval": .67, "factor": .43,
        }
    elif mode == "echo":
        areas = [area("circle", mx, mz, 3.0+stage*.22)] if gap < 5 else [area("circle", px, pz, 2.1)]
        first = areas[0]
        after = area("ring", first["x"], first["z"], 6.5, inner=2.12) | {
            "warning": .89 - .065*stage, "life": .24, "interval": 1.0, "factor": .91,
        }
    else:
        if gap <= stats["range"] + .45 and strikes % 2:
            areas = [area("circle", mx, mz, stats["range"]+.6)]
        elif stats.get("pattern") == "target":
            areas = [area("circle", px, pz, 2.5)]
        elif stats.get("pattern") == "cone":
            areas = [area("cone", mx, mz, 8.2)]
        else:
            areas = [area("line", mx, mz, 9.2, yaw, 1.18)]
    spot = areas[0]
    wind = max(.72, stats["wind"]+(0 if mode == "base" else .29)-stage*.095)
    monster.update(
        strikes=strikes, bossPhase=stage, bossCursor=cursor, attackAreas=areas, attackName=NAMES[mode],
        aftershock=after, special=mode!="base", wind=wind, windTotal=wind, stun=0,
        lockRot=yaw, warnX=spot["x"], warnZ=spot["z"], warnShape=spot["shape"], warnR=spot["r"], warnWidth=spot["width"],
    )


def multiplier(monster, rules):
    return (1, 1.11, 1.24)[phase(monster, rules)]
