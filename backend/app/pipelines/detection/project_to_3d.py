import numpy as np


def project_detection_to_3d(
    bbox,
    frame_data,
    camera,
    sparse_points,
    max_dist=0.15
):
    """
    bbox: (x1, y1, x2, y2)
    frame_data: one entry from scene["frames"]
    camera: scene["camera"]
    sparse_points: scene["points"]
    """

    # --- 1. bbox center ---
    u = (bbox[0] + bbox[2]) / 2.0
    v = (bbox[1] + bbox[3]) / 2.0

    fx, fy = camera["fx"], camera["fy"]
    cx, cy = camera["cx"], camera["cy"]

    # --- 2. Ray in camera space ---
    x = (u - cx) / fx
    y = (v - cy) / fy
    ray_cam = np.array([x, y, 1.0])
    ray_cam /= np.linalg.norm(ray_cam)

    # --- 3. Camera pose ---
    R = np.array(frame_data["rotation"])
    t = np.array(frame_data["translation"])

    # Camera center in world space
    C = -R.T @ t

    # Ray direction in world space
    ray_world = R.T @ ray_cam
    ray_world /= np.linalg.norm(ray_world)

    best_point = None
    best_dist = float("inf")

    # --- 4. Ray–point association ---
    for p in sparse_points:
        P = np.array(p["xyz"])
        v = P - C
        proj_len = np.dot(v, ray_world)

        if proj_len < 0:
            continue

        closest = C + proj_len * ray_world
        dist = np.linalg.norm(P - closest)

        if dist < best_dist and dist < max_dist:
            best_dist = dist
            best_point = P

    if best_point is None:
        return None

    return {
        "xyz": best_point.tolist(),
        "error": float(best_dist)
    }
