"""Fixed 2D positions for the mechanism graph, so the browser can draw it without a physics engine.

Enzymes sit on an ellipse. Medicines are grouped by the set of enzymes they touch. A group that touches one
enzyme forms a petal just outside that enzyme. A group that touches several enzymes sits between them, near the
middle. Inside a group the medicines are laid out on a sunflower spiral, so nothing overlaps and the result is
deterministic.
"""
from __future__ import annotations

import math
from collections import defaultdict

WIDTH, HEIGHT = 1000.0, 820.0
GOLDEN = 2.399963229728653
SPACING = 9.5  # distance scale between neighbouring medicines
HUB_CLEARANCE = 46.0


def _spiral(n: int) -> list[tuple[float, float]]:
    return [(SPACING * math.sqrt(i + 0.6) * math.cos(i * GOLDEN), SPACING * math.sqrt(i + 0.6) * math.sin(i * GOLDEN)) for i in range(n)]


def compute_layout(
    drug_ids: list[str], enzyme_names: list[str], links: list[tuple[str, str]]
) -> dict[str, dict[str, list[float]]]:
    """links: (drug_id, enzyme_name) pairs. Returns {'enzymes': {name: [x, y]}, 'drugs': {id: [x, y]}}."""
    cx, cy = WIDTH / 2, HEIGHT / 2 + 55
    rx, ry = 0.31 * WIDTH, 0.255 * HEIGHT
    degree = {e: sum(1 for _, x in links if x == e) for e in enzyme_names}
    ordered = sorted(enzyme_names, key=lambda e: (-degree[e], e))
    around = ordered[0::2] + ordered[1::2][::-1]  # big hubs spread apart, small ones fill the gaps
    hubs: dict[str, tuple[float, float]] = {}
    for i, name in enumerate(around):
        angle = -math.pi / 2 + 2 * math.pi * i / len(around)
        hubs[name] = (cx + rx * math.cos(angle), cy + ry * math.sin(angle))

    touches: dict[str, set[str]] = defaultdict(set)
    for d, e in links:
        if e in hubs:
            touches[d].add(e)
    groups: dict[frozenset[str], list[str]] = defaultdict(list)
    for d in sorted(drug_ids):
        if touches.get(d):
            groups[frozenset(touches[d])].append(d)

    out: dict[str, list[float]] = {}
    used: list[tuple[float, float, float]] = []  # (x, y, radius) of placed groups
    for signature, members in sorted(groups.items(), key=lambda kv: (len(kv[0]), -len(kv[1]), sorted(kv[0]))):
        offsets = _spiral(len(members))
        radius = SPACING * math.sqrt(len(members) + 0.6) + 6
        if len(signature) == 1:
            (name,) = signature
            hx, hy = hubs[name]
            vx, vy = hx - cx, hy - cy
            norm = math.hypot(vx, vy) or 1.0
            centre = (hx + vx / norm * (HUB_CLEARANCE + radius), hy + vy / norm * (HUB_CLEARANCE + radius))
        else:
            xs = [hubs[e][0] for e in signature]
            ys = [hubs[e][1] for e in signature]
            centre = (sum(xs) / len(xs), sum(ys) / len(ys))
            # Nudge toward the middle of the canvas, and away from groups already placed there.
            for _ in range(40):
                clash = next(((ux, uy, ur) for ux, uy, ur in used if math.hypot(centre[0] - ux, centre[1] - uy) < ur + radius), None)
                if not clash:
                    break
                dx, dy = centre[0] - clash[0], centre[1] - clash[1]
                dist = math.hypot(dx, dy) or 1.0
                push = clash[2] + radius - dist + 2
                centre = (centre[0] + dx / dist * push, centre[1] + dy / dist * push)
        used.append((centre[0], centre[1], radius))
        for d, (ox, oy) in zip(members, offsets):
            x = min(max(centre[0] + ox, 24.0), WIDTH - 24.0)
            y = min(max(centre[1] + oy, 24.0), HEIGHT - 24.0)
            out[d] = [round(x, 1), round(y, 1)]
    return {
        "enzymes": {k: [round(v[0], 1), round(v[1], 1)] for k, v in hubs.items()},
        "drugs": out,
    }
