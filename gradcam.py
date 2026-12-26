"""Grad-CAM for the three Keras models.

The feature map used is the input of the global average pooling layer. Pooling is a
plain mean, so the channel weights of Grad-CAM (the mean gradient over the map) equal
the gradient at the pooled vector, up to a constant that normalising removes. This
avoids reaching into the nested backbone.
"""
import base64
import io

import numpy as np
import tensorflow as tf
from PIL import Image

import inference

MAX_SIDE = 640


def heatmap(model, x):
    """Returns (map in 0..1, index of the predicted class)."""
    net = inference.NETS[model]
    fmap, pooled, probs = net(x)
    k = int(probs.argmax())
    v = tf.constant(pooled[None])
    with tf.GradientTape() as tape:
        tape.watch(v)
        h = v
        for layer in net.head[:-1]:
            h = layer(h, training=False)
        last = net.head[-1]  # class score before softmax
        score = tf.linalg.matvec(tf.cast(last.kernel, tf.float32), tf.cast(h, tf.float32)[0],
                                 transpose_a=True)[k] + tf.cast(last.bias, tf.float32)[k]
    cam = np.maximum(fmap @ tape.gradient(score, v).numpy()[0], 0)
    return (cam / cam.max() if cam.max() > 0 else cam), k


def _png(im):
    b = io.BytesIO()
    im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def explain(im, model):
    cam, k = heatmap(model, inference.to_input(im))
    view = im.copy()
    view.thumbnail((MAX_SIDE, MAX_SIDE))
    c = np.asarray(Image.fromarray(cam.astype(np.float32)).resize(view.size, Image.BICUBIC)).clip(0, 1)[..., None]
    jet = np.clip(1.5 - np.abs(4 * c - np.array([3, 2, 1])), 0, 1) * 255
    a = 0.6 * c  # cold areas keep the original pixels
    mix = np.asarray(view) * (1 - a) + jet * a
    return {"status": "ok", "model": model, "label": inference.CLASSES[k], "empty": not cam.any(),
            "original": _png(view), "gradcam": _png(Image.fromarray(mix.astype(np.uint8)))}
