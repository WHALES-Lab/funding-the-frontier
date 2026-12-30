"""Layout of the Main View impact clusters.

The clusters (one bubble treemap per impact type) lie around the center grant cluster and share
one scale. A linear program keeps the directions and distance ratios of the entity-type
force-directed graph. Where its result has clusters that are too small or overlap the grant
cluster, the positions are free instead, close to the force-directed directions.
"""

import itertools

import numpy as np
from scipy.optimize import linprog, minimize

# Free positions
GAP_RATIO = 0.01  # Minimum gap between circles, relative to the side of the view
MIN_SCALE_RATIO = 0.93  # Scale given up at most to follow the force-directed directions
SLACK = 0.96  # Share of the scale that is used; the rest becomes even white space
MAX_BUBBLE_RATIO = 0.6  # Largest single bubble, relative to the grant cluster radius
NUM_ROTATIONS = 4  # Start layouts per circular order of the clusters
# When the result of the linear program is fine
MIN_READABLE_RATIO = 1 / 3  # Smallest cluster radius, relative to the grant cluster
OVERLAP_TOLERANCE = 0.01  # Bubble on the grant cluster, relative to its radius


def layout_bubble_treemap_lp(
    svgMaxR,
    grantGlyphGroupR,
    circumscribedRadii,
    ray_unit_vectors,
    relative_lengths,
):
    """Solve the LP that maximizes the circle scale s and edge length scale k.

    Args:
        svgMaxR: Radius of the outer SVG circle.
        grantGlyphGroupR: Radius of the center grant glyph group circle.
        circumscribedRadii: Dict {impact_type: R_i}.
        ray_unit_vectors: Dict {impact_type: np.array([ux, uy])}; normalized in place.
        relative_lengths: Dict {impact_type: L_i}.

    Returns:
        Dict with "Scale" and "CentersXY".

    Raises:
        ValueError: If a ray vector is not valid.
        RuntimeError: If the LP is infeasible or fails.
    """
    types = list(circumscribedRadii.keys())
    for t in types:
        u = np.asarray(ray_unit_vectors[t], dtype=float)
        nu = np.linalg.norm(u)
        if not np.isfinite(nu) or nu == 0:
            raise ValueError(f"ray_unit_vectors[{t}] is not a valid unit vector")
        ray_unit_vectors[t] = u / nu

    # Variables: x = [s, k]
    c = np.array([-1.0, 0.0])  # Maximize s <=> minimize -s
    A = []
    b = []

    R_svg = float(svgMaxR)
    Rg = float(grantGlyphGroupR)

    # Inner non-overlap: s <= (Li/Ri) k - (Rg/Ri)
    for t in types:
        Ri = float(circumscribedRadii[t])
        Li = float(relative_lengths[t])
        A.append(np.array([1.0, -(Li / Ri)]))
        b.append(-(Rg / Ri))

    # Outer boundary: s <= -(Li/Ri) k + (R_svg/Ri)
    for t in types:
        Ri = float(circumscribedRadii[t])
        Li = float(relative_lengths[t])
        A.append(np.array([1.0, (Li / Ri)]))
        b.append(R_svg / Ri)

    # Pairwise non-overlap: s <= cij * k
    for a, btype in itertools.combinations(types, 2):
        Ra = float(circumscribedRadii[a])
        La = float(relative_lengths[a])
        ua = ray_unit_vectors[a]
        Rb = float(circumscribedRadii[btype])
        Lb = float(relative_lengths[btype])
        ub = ray_unit_vectors[btype]
        diff = La * ua - Lb * ub
        dij_coeff = np.linalg.norm(diff)
        cij = dij_coeff / (Ra + Rb) if (Ra + Rb) > 0 else np.inf
        A.append(np.array([1.0, -cij]))
        b.append(0.0)

    A_ub = np.vstack(A)
    b_ub = np.array(b)
    bounds = [(0, None), (0, None)]  # s >= 0, k >= 0

    res = linprog(c, A_ub=A_ub, b_ub=b_ub, bounds=bounds, method="highs")
    if not res.success:
        raise RuntimeError(f"LP infeasible or failed: {res.message}")

    s_opt, k_opt = res.x

    centers = {}
    for t in types:
        Li = float(relative_lengths[t])
        d = k_opt * Li
        u = ray_unit_vectors[t]
        centers[t] = (d * u[0], d * u[1])

    return {
        "Scale": s_opt,
        "CentersXY": centers,
    }


def make_constraints(radii, width, height, grant_radius, gap):
    """Create the constraints of the model.

    Args:
      radii: Array of the n circumscribed radii.
      width: Width of the view.
      height: Height of the view.
      grant_radius: Radius of the center grant cluster.
      gap: Minimum gap between circles.

    Returns:
      Tuple (gaps, jacobian): functions of (positions, scale), with positions
        [x_1..x_n, y_1..y_n]. `gaps` returns the free space of every constraint (all >= 0
        in a valid layout); the last column of `jacobian` is the derivative by the scale.
    """
    n = len(radii)
    k = np.arange(n)
    i, j = np.triu_indices(n, 1)
    pair = 5 * n + np.arange(len(i))

    def gaps(p, s):
        x, y, r = p[:n], p[n:], s * radii
        return (
            np.concatenate(
                [
                    np.hypot(x, y) - grant_radius - r,
                    width / 2 - r - x,
                    width / 2 - r + x,
                    height / 2 - r - y,
                    height / 2 - r + y,
                    np.hypot(x[i] - x[j], y[i] - y[j]) - r[i] - r[j],
                ]
            )
            - gap
        )

    def jacobian(p, s):
        x, y = p[:n], p[n:]
        d = np.hypot(x, y) + 1e-12
        dx, dy = x[i] - x[j], y[i] - y[j]
        dij = np.hypot(dx, dy) + 1e-12
        jac = np.zeros((5 * n + len(i), 2 * n + 1))
        jac[k, k], jac[k, n + k] = x / d, y / d
        jac[n + k, k], jac[2 * n + k, k] = -1, 1
        jac[3 * n + k, n + k], jac[4 * n + k, n + k] = -1, 1
        jac[: 5 * n, -1] = -np.tile(radii, 5)
        jac[pair, i], jac[pair, j] = dx / dij, -dx / dij
        jac[pair, n + i], jac[pair, n + j] = dy / dij, -dy / dij
        jac[pair, -1] = -(radii[i] + radii[j])
        return jac

    return gaps, jacobian


def find_layouts(n, gaps, jacobian, width, height, grant_radius):
    """Maximize the scale from every circular order of the clusters.

    The problem is not convex: each start ends in the best layout of its arrangement.

    Returns:
      List of (positions, scale).
    """
    unit = min(width, height)
    objective_jac = np.append(np.zeros(2 * n), -1.0 / unit)
    constraint = {
        "type": "ineq",
        "fun": lambda z: gaps(z[:-1], z[-1]) / unit,
        "jac": lambda z: jacobian(z[:-1], z[-1]) / unit,
    }
    layouts = []
    for order in itertools.permutations(range(1, n)):
        slot = np.argsort((0,) + order)
        for rotation in range(NUM_ROTATIONS):
            # 0.1: off the symmetry axes, where the gradient vanishes
            angle = 2 * np.pi * slot / n + rotation * np.pi / NUM_ROTATIONS + 0.1
            start = np.concatenate(
                [
                    (width / 2 + grant_radius) / 2 * np.cos(angle),
                    (height / 2 + grant_radius) / 2 * np.sin(angle),
                    [0.1 * unit],
                ]
            )
            res = minimize(
                lambda z: -z[-1] / unit,
                start,
                jac=lambda z: objective_jac,
                constraints=[constraint],
                method="SLSQP",
                options={"maxiter": 80, "ftol": 1e-7},
            )
            if res.x[-1] > 0 and gaps(res.x[:-1], res.x[-1]).min() > -1e-4 * unit:
                layouts.append((res.x[:-1], res.x[-1]))
    return layouts


def balance_white_space(positions, scale, gaps, jacobian, unit):
    """Spread the clusters evenly at a fixed scale: maximize the product of all gaps."""

    def objective(p):
        return -np.log(np.maximum(gaps(p, scale) / unit, 1e-9)).sum()

    def objective_jac(p):
        g = np.maximum(gaps(p, scale), 1e-9 * unit)
        return -(jacobian(p, scale)[:, :-1] / g[:, None]).sum(axis=0)

    res = minimize(
        objective, positions, jac=objective_jac, method="BFGS", options={"maxiter": 60}
    )
    return res.x if gaps(res.x, scale).min() >= 0 else positions


def solve_unified(
    width, height, grant_radius, circles, rays, max_bubble_r, max_cluster_r
):
    """Place the clusters as large as possible in the view.

    Args:
      width: Width of the view.
      height: Height of the view.
      grant_radius: Radius of the center grant cluster.
      circles: Dict {impact_type: {"x", "y", "r"}}, the circumscribed circle of the
        cluster, relative to the cluster position.
      rays: Dict {impact_type: [ux, uy]}, the force-directed directions.
      max_bubble_r: Radius of the largest bubble of all clusters.
      max_cluster_r: Maximum radius of a cluster in the view.

    Returns:
      Tuple (scale, {impact_type: [x, y]}).

    Raises:
      RuntimeError: If the view is too small for any layout.
    """
    types = sorted(circles)
    n = len(types)
    radii = np.array([circles[t]["r"] for t in types], dtype=float)
    max_r = radii.max()
    radii = radii / max_r
    unit = min(width, height)
    gaps, jacobian = make_constraints(
        radii, width, height, grant_radius, GAP_RATIO * unit
    )
    layouts = find_layouts(n, gaps, jacobian, width, height, grant_radius)
    if not layouts:
        raise RuntimeError("No layout found: the view is too small")

    # Mirrored layouts are equally good
    best = max(s for _, s in layouts)
    candidates = [
        (np.concatenate([fx * p[:n], fy * p[n:]]), s)
        for p, s in layouts
        if s >= MIN_SCALE_RATIO * best
        for fx in (1, -1)
        for fy in (1, -1)
    ]
    u = np.array([rays[t] for t in types], dtype=float)

    def similarity(p):
        """Sum of the cosines between the cluster and the force-directed directions."""
        x, y = p[:n], p[n:]
        return ((x * u[:, 0] + y * u[:, 1]) / np.hypot(x, y)).sum()

    # Rounded: a numerically equal similarity must not decide
    p, scale = max(candidates, key=lambda c: (round(similarity(c[0]), 3), c[1]))
    scale = min(
        SLACK * scale,
        MAX_BUBBLE_RATIO * grant_radius * max_r / max_bubble_r,
        max_cluster_r,
    )
    p = balance_white_space(p, scale, gaps, jacobian, unit)
    scale = scale / max_r
    # From the center of the circumscribed circle to the cluster position
    return scale, {
        t: [p[i] - scale * circles[t]["x"], p[n + i] - scale * circles[t]["y"]]
        for i, t in enumerate(types)
    }


def is_ray_layout_valid(scale, positions, grant_radius, half_extents, bubbles):
    """Check that the clusters are readable and no bubble lies on the grant cluster."""
    if scale * max(half_extents.values()) < MIN_READABLE_RATIO * grant_radius:
        return False
    min_distance = (1 - OVERLAP_TOLERANCE) * grant_radius
    return all(
        np.hypot(x + scale * b["x"], y + scale * b["y"])
        >= min_distance + scale * b["r"]
        for t, (x, y) in positions.items()
        for b in bubbles[t]
    )


def calc_layout_optimization_params(
    svg_max_r,
    grant_glyph_group_r,
    circumscribed_radii_dict,
    ray_unit_vector_dict,
    relative_length_dict,
    circumscribed_circle_dict,
    bubble_dict,
):
    """Calculate the scale and the positions of the impact clusters.

    The result of the linear program is kept where it is fine. When it has no solution, leaves
    the clusters too small or puts a bubble on the grant cluster, the positions c_i are free (R_i: cluster radius, s: shared scale):
      maximize    s
      subject to  |c_i| >= R_grant + s * R_i + gap              (not on the grant cluster)
                  |c_i - c_j| >= s * (R_i + R_j) + gap          (clusters do not overlap)
                  |x_i| <= W / 2 - s * R_i - gap, same for y    (inside the view)
    in the square around the outer SVG circle, with a limited cluster size. Among layouts of
    nearly the same scale, the one closest to the force-directed directions is used.

    Args:
      svg_max_r: Radius of the outer SVG circle.
      grant_glyph_group_r: Radius of the center grant glyph group circle.
      circumscribed_radii_dict: Dict {impact_type: R_i}, half of the longer bounding box side.
      ray_unit_vector_dict: Dict {impact_type: [ux, uy]}.
      relative_length_dict: Dict {impact_type: L_i}.
      circumscribed_circle_dict: Dict {impact_type: {"x", "y", "r"}}, the smallest circle around
        the cluster, relative to the cluster position.
      bubble_dict: Dict {impact_type: [{"x", "y", "r"}]}, the bubbles relative to the cluster
        position.

    Returns:
      Dict with "Scale" and "CentersXY".

    Raises:
      RuntimeError: If the view is too small for any layout.
    """
    try:
        result = layout_bubble_treemap_lp(
            svg_max_r,
            grant_glyph_group_r,
            circumscribed_radii_dict,
            ray_unit_vector_dict,
            relative_length_dict,
        )
        scale, positions = result["Scale"], result["CentersXY"]
        is_valid = is_ray_layout_valid(
            scale, positions, grant_glyph_group_r, circumscribed_radii_dict, bubble_dict
        )
    except RuntimeError:  # No solution
        is_valid = False
    if not is_valid:
        scale, positions = solve_unified(
            2 * svg_max_r,
            2 * svg_max_r,
            grant_glyph_group_r,
            circumscribed_circle_dict,
            ray_unit_vector_dict,
            max(b["r"] for bubbles in bubble_dict.values() for b in bubbles),
            (svg_max_r - grant_glyph_group_r) / 2,  # Half the width of the free ring
        )
    return {
        "Scale": float(scale),
        "CentersXY": {t: [float(x), float(y)] for t, (x, y) in positions.items()},
    }
