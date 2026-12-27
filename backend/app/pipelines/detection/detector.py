from ultralytics import YOLO
import torch


class ObjectDetector:
    def __init__(
        self,
        model_name="yolov8n.pt",
        conf_threshold=0.10,
        batch_size=16,
    ):
        self.model = YOLO(model_name)
        self.conf_threshold = conf_threshold
        self.batch_size = max(1, int(batch_size))
        self.device = 0 if torch.cuda.is_available() else "cpu"
        self.use_half = torch.cuda.is_available()

    def detect_batch(self, image_paths):
        batch_detections = {}
        if not image_paths:
            return batch_detections

        results = self.model.predict(
            source=image_paths,
            conf=self.conf_threshold,
            batch=self.batch_size,
            device=self.device,
            half=self.use_half,
            verbose=False,
            stream=False,
            workers=0,
        )

        for img_path, result in zip(image_paths, results):
            detections = []

            if result.boxes is not None:
                for box in result.boxes:
                    confidence = float(box.conf.item())
                    if confidence < self.conf_threshold:
                        continue

                    class_id = int(box.cls.item())
                    x1, y1, x2, y2 = box.xyxy[0].tolist()

                    detections.append({
                        "class": self.model.names[class_id],
                        "confidence": confidence,
                        "bbox": [x1, y1, x2, y2],
                    })

            batch_detections[img_path] = detections

        return batch_detections
