from ultralytics import YOLO

class ObjectDetector:
    def __init__(self, model_name="yolov8n.pt", conf_threshold=0.55):
        self.model = YOLO(model_name)
        self.conf_threshold = conf_threshold

    def detect_batch(self, image_paths):
        """
        image_paths: List[str]
        Returns: Dict[image_path, List[detections]]
        """

        results = self.model(image_paths, conf=self.conf_threshold)
        batch_detections = {}

        for img_path, result in zip(image_paths, results):
            detections = []

            if result.boxes is None:
                batch_detections[img_path] = detections
                continue

            for box in result.boxes:
                conf = float(box.conf)
                if conf < self.conf_threshold:
                    continue

                cls_id = int(box.cls)
                x1, y1, x2, y2 = box.xyxy[0].tolist()

                detections.append({
                    "class": self.model.names[cls_id],
                    "confidence": conf,
                    "bbox": [x1, y1, x2, y2]
                })

            batch_detections[img_path] = detections

        return batch_detections
