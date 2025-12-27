from ultralytics import YOLO

class ObjectDetector:
    def __init__(self, model_name="yolov8n.pt"):
        self.model = YOLO(model_name)

    def detect(self, image_path):
        results = self.model(image_path)[0]

        detections = []
        for box in results.boxes:
            cls_id = int(box.cls)
            conf = float(box.conf)
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            detections.append({
                "class": self.model.names[cls_id],
                "confidence": conf,
                "bbox": [x1, y1, x2, y2]
            })

        return detections
