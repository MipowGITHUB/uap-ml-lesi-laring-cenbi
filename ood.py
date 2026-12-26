"""Out-of-class gate: turns away images that are clearly not laryngeal NBI."""
import json
import os

import numpy as np


class Gate:
    def __init__(self, model_dir):
        z = np.load(os.path.join(model_dir, "ood.npz"))
        self.mean = z["mean"].astype(np.float64)
        self.prec = z["prec"].astype(np.float64)
        self.thr = float(z["thr"])
        with open(os.path.join(model_dir, "ood_rule.json")) as f:
            self.sd_min = json.load(f)["sd_min"]

    def check(self, x, features):
        """x: uint8 (224, 224, 3). features: pooled EfficientNetB0 features (1280)."""
        d = features.astype(np.float64) - self.mean
        distance = float(d @ self.prec @ d)
        flat = x.reshape(-1, 3).astype(np.float64).std(axis=0).mean() < self.sd_min
        return distance, bool(distance > self.thr or flat)
