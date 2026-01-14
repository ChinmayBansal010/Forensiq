from ultralytics import YOLO
import torch

class ObjectDetector:
    def __init__(self, model_name="yolov8n.pt", conf_threshold=0.10):
        self.model = YOLO(model_name)
        self.conf_threshold = conf_threshold

    def detect_batch(self, image_paths):
        batch_detections = {}

        for img_path in image_paths:
            results = self.model(
                img_path,
                conf=self.conf_threshold,
                verbose=False,
                stream=False,
                workers=0
            )

            detections = []
            result = results[0]

            if result.boxes is not None:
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
            torch.cuda.synchronize()
            torch.cuda.empty_cache()

        return batch_detections