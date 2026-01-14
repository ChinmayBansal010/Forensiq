import math


def dist(a, b):
    return math.sqrt(
        (a[0] - b[0])**2 +
        (a[1] - b[1])**2 +
        (a[2] - b[2])**2
    )


def generate_timeline(
    trajectories,
    move_thresh=0.25
):
    """
    trajectories: list from trajectories.json
    """

    events = []

    for traj in trajectories:
        points = traj["points"]
        traj_id = traj["id"]
        cls = traj["class"]

        if len(points) == 0:
            continue

        # ENTER
        events.append({
            "time": points[0]["frame"],
            "type": "enter",
            "trajectory": traj_id,
            "class": cls
        })

        # MOVE
        for i in range(1, len(points)):
            d = dist(points[i]["xyz"], points[i - 1]["xyz"])
            if d > move_thresh:
                events.append({
                    "time": points[i]["frame"],
                    "type": "move",
                    "trajectory": traj_id,
                    "distance": round(d, 3)
                })

        # EXIT
        events.append({
            "time": points[-1]["frame"],
            "type": "exit",
            "trajectory": traj_id,
            "class": cls
        })

    # Sort globally by time
    events.sort(key=lambda e: e["time"])
    return events
