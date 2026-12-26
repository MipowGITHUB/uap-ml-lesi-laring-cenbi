"""Model loading, preprocessing and prediction. Models load once, at import."""
import io
import os
import threading

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
# Otherwise Ultralytics runs pip install when someone uploads an unreadable file
os.environ.setdefault("YOLO_AUTOINSTALL", "false")

import keras
import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps
from ultralytics import YOLO

import ood

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
CLASSES = ["Jinak", "Displasia Rendah", "Ganas"]
KERAS_FILES = {
    "custom_cnn": "cnn.keras",
    "resnet50v2": "resnet50v2.keras",
    "efficientnetb0": "efficientnetb0.keras",
}
MODELS = [*KERAS_FILES, "yolov8s_cls"]
MAX_PIXELS = 50_000_000


class BadImage(Exception):
    """The uploaded bytes are not a readable JPG or PNG."""


class KerasNet:
    """One saved model, run once to get its feature map, pooled features and probabilities."""

    def __init__(self, path):
        model = keras.models.load_model(path, compile=False)
        i = next(i for i, layer in enumerate(model.layers)
                 if isinstance(layer, keras.layers.GlobalAveragePooling2D))
        gap = model.layers[i]
        self.head = model.layers[i + 1:]  # everything after pooling, used by Grad-CAM
        net = keras.Model(model.inputs, [gap.input, gap.output, model.output])
        self._run = tf.function(
            lambda x: [tf.cast(t, tf.float32) for t in net(x, training=False)],
            input_signature=[tf.TensorSpec((None, 224, 224, 3), tf.float32)])

    def __call__(self, x):
        """x: uint8 (224, 224, 3). Returns feature map, pooled features, probabilities."""
        # 0..255 on purpose: rescaling lives inside the saved models
        return [t.numpy()[0] for t in self._run(tf.constant(x[None], tf.float32))]


NETS = {name: KerasNet(os.path.join(MODEL_DIR, f)) for name, f in KERAS_FILES.items()}
_yolo = YOLO(os.path.join(MODEL_DIR, "yolov8s_cls.pt"))
_yolo_lock = threading.Lock()  # an Ultralytics predictor is not thread-safe
_gate = ood.Gate(MODEL_DIR)


def read_image(data):
    """Decode bytes to an upright RGB PIL image."""
    try:
        im = Image.open(io.BytesIO(data), formats=("JPEG", "PNG"))
        if im.width * im.height > MAX_PIXELS:
            raise BadImage("too many pixels")
        return ImageOps.exif_transpose(im).convert("RGB")
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as e:
        raise BadImage(str(e)) from e


def to_input(im):
    """Same resize as the training notebook. Do not change it."""
    return np.asarray(im.resize((224, 224), Image.BILINEAR))


def predict_yolo(x):
    with _yolo_lock:  # Ultralytics reads numpy arrays as BGR
        r = _yolo.predict([np.ascontiguousarray(x[..., ::-1])], imgsz=224, device="cpu", verbose=False)[0]
        return r.probs.data.cpu().numpy()


def predict(im, model):
    """im: PIL image from read_image(). The gate runs first, then the chosen model."""
    x = to_input(im)
    _, features, effnet_probs = NETS["efficientnetb0"](x)
    distance, rejected = _gate.check(x, features)
    out = {"model": model, "ood_distance": distance, "ood_threshold": _gate.thr}
    if rejected:
        return {**out, "status": "rejected", "reason": "not_laryngeal_nbi"}
    if model == "yolov8s_cls":
        p = predict_yolo(x)
    elif model == "efficientnetb0":
        p = effnet_probs
    else:
        p = NETS[model](x)[2]
    return {**out, "status": "ok", "probs": dict(zip(CLASSES, map(float, p))),
            "label": CLASSES[int(p.argmax())]}


# The first call of each network traces a graph. Pay for it at startup.
_blank = np.zeros((224, 224, 3), np.uint8)
for _net in NETS.values():
    _net(_blank)
predict_yolo(_blank)
