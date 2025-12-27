import math
from collections import defaultdict


def euclidean(a, b):
    return math.sqrt(
        (a[0] - b[0])**2 +
        (a[1] - b[1])**2 +
        (a[2] - b[2])**2
    )


def associate_events_to_trajectories(
    events,
    max_dist=0.5,
    max_frame_gap=2
):
    """
    events: list of dicts from events.json
    """

    trajectories = []
    traj_id_counter = 0

    # sort events temporally
    events = sorted(events, key=lambda e: e["frame"])

    for event in events:
        frame_idx = int(event["frame"].split("_")[1].split(".")[0])
        assigned = False

        for traj in trajectories:
            if traj["class"] != event["class"]:
                continue

            last_point = traj["points"][-1]
            last_frame = last_point["frame"]

            if frame_idx - last_frame > max_frame_gap:
                continue

            dist = euclidean(event["xyz"], last_point["xyz"])

            if dist < max_dist:
                traj["points"].append({
                    "frame": frame_idx,
                    "xyz": event["xyz"],
                    "error": event["error"],
                    "confidence": event["confidence"]
                })
                assigned = True
                break

        if not assigned:
            traj_id_counter += 1
            trajectories.append({
                "id": f"traj_{traj_id_counter}",
                "class": event["class"],
                "points": [{
                    "frame": frame_idx,
                    "xyz": event["xyz"],
                    "error": event["error"],
                    "confidence": event["confidence"]
                }]
            })

    # compute trajectory-level confidence
    for traj in trajectories:
        traj["confidence"] = sum(
            p["confidence"] for p in traj["points"]
        ) / len(traj["points"])

    return trajectories
