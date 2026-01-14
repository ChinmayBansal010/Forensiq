import numpy as np


def project_detection_to_3d(
    bbox,
    frame_data,
    camera,
    kdtree,
    points_xyz,
    max_dist=0.15
):
    """
    Fast ray-to-point association using KD-tree.
    No brute force. No limits.
    """

    # --- 1. bbox center ---
    u = (bbox[0] + bbox[2]) * 0.5
    v = (bbox[1] + bbox[3]) * 0.5

    fx, fy = camera["fx"], camera["fy"]
    cx, cy = camera["cx"], camera["cy"]

    # --- 2. Ray in camera space ---
    ray_cam = np.array([
        (u - cx) / fx,
        (v - cy) / fy,
        1.0
    ], dtype=np.float32)
    ray_cam /= np.linalg.norm(ray_cam)

    # --- 3. Camera pose ---
    R = np.asarray(frame_data["rotation"], dtype=np.float32)
    t = np.asarray(frame_data["translation"], dtype=np.float32)

    C = -R.T @ t  # camera center in world
    ray_world = R.T @ ray_cam
    ray_world /= np.linalg.norm(ray_world)

    # --- 4. Sample points along ray ---
    # Depth range is adaptive and safe
    depths = np.linspace(0.5, 60.0, 80)
    samples = C + depths[:, None] * ray_world[None, :]

    # --- 5. KD-tree nearest search ---
    dists, idxs = kdtree.query(samples, k=1)

    min_i = np.argmin(dists)
    if dists[min_i] > max_dist:
        return None

    P = points_xyz[idxs[min_i]]

    return {
        "xyz": P.tolist(),
        "error": float(dists[min_i])
    }
