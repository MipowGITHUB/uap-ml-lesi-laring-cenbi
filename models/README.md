# models/

Files the web app loads. They come from `models/deploy/` on Drive (inference copies without optimizer state). `*.keras` files are tracked with Git LFS.

| File | Used for |
|---|---|
| `cnn.keras` | Custom CNN |
| `resnet50v2.keras` | ResNet50V2 |
| `efficientnetb0.keras` | EfficientNetB0, also the features of the out-of-class check |
| `yolov8s_cls.pt` | YOLOv8s-cls |
| `ood.npz`, `ood_rule.json` | Statistics and thresholds of the out-of-class check |
