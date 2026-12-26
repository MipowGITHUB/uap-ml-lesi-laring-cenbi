"""Rebuild data/metrics_web.json and results/reports/ from the notebook's outputs.

    python scripts/build_metrics.py <folder exported from Drive>

The folder needs data/meta.csv, models/split.json, models/metrics.json and models/probs_*.npy.
The script stops if a recomputed confusion matrix differs from metrics.json.
"""
import csv
import json
import os
import sys

import numpy as np

src = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI = ["Benign", "Low-grade", "Malignant"]


def load(*p):
    with open(os.path.join(src, *p)) as f:
        return json.load(f)


with open(os.path.join(src, "data", "meta.csv")) as f:
    test = set(load("models", "split.json")["test"])
    rows = [r for r in csv.DictReader(f) if r["patient_id"] in test]
# meta.csv "label" is the dataset's binary label, so the 3 classes come from histology
y = np.array([1 if r["histo"] == "Low_grade_dysplasia"
              else 2 if r["top"] == "Malignant" or r["histo"].startswith("High_grade") else 0 for r in rows])
ids = np.array([r["patient_id"] for r in rows])
met = load("models", "metrics.json")

files = [("Custom CNN", "custom_cnn"), ("ResNet50V2", "resnet50v2"),
         ("EfficientNetB0", "efficientnetb0"), ("YOLOv8s-cls", "yolov8s-cls")]
probs = {name: np.load(os.path.join(src, "models", f"probs_{f}.npy")) for name, f in files}
probs["Mean of 4 models"] = sum(probs.values()) / 4


def confusion(true, pred):
    c = np.zeros((3, 3), int)
    np.add.at(c, (true, pred), 1)
    return c


def prf(c):
    p = c.diagonal() / c.sum(0).clip(1)
    r = c.diagonal() / c.sum(1).clip(1)
    return p, r, 2 * p * r / (p + r).clip(1e-12)


out = []
os.makedirs(os.path.join(root, "results", "reports"), exist_ok=True)
for name, p in probs.items():
    k = p.argmax(1)
    c = confusion(y, k)
    if name in met["models"]:
        assert c.tolist() == met["models"][name]["confusion_matrix"], name
    precision, recall, f1 = prf(c)
    patients = sorted(test)  # per patient: average the probabilities of that patient's images
    pc = confusion([y[ids == i][0] for i in patients], [p[ids == i].mean(0).argmax() for i in patients])
    t, h, s = y == 2, k == 2, p[:, 2]
    neg = np.sort(s[~t])
    auc = (np.searchsorted(neg, s[t], "left") + np.searchsorted(neg, s[t], "right")).sum() / 2 / t.sum() / len(neg)
    r3 = lambda v: round(float(v), 3)
    out.append({"name": name, "accuracy": r3((k == y).mean()), "f1_image": r3(f1.mean()),
                "f1_patient": r3(prf(pc)[2].mean()), "precision": [r3(v) for v in precision],
                "recall": [r3(v) for v in recall], "confusion": c.tolist(),
                "binary": {"accuracy": r3((t == h).mean()), "sensitivity": r3(h[t].mean()),
                           "specificity": r3((~h[~t]).mean()), "auc": r3(auc)}})
    slug = name.lower().replace(" ", "_")
    with open(os.path.join(root, "results", "reports", f"classification_report_{slug}.csv"), "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["class", "precision", "recall", "f1", "support"])
        for i, cls in enumerate(UI):
            w.writerow([cls, r3(precision[i]), r3(recall[i]), r3(f1[i]), int(c[i].sum())])
        w.writerow(["macro avg", r3(precision.mean()), r3(recall.mean()), r3(f1.mean()), len(y)])

with open(os.path.join(root, "data", "metrics_web.json"), "w") as f:
    json.dump({"test": {"images": len(y), "patients": len(test), "baseline_accuracy": round(float((y == 0).mean()), 3),
                        "baseline_binary_accuracy": round(float((y != 2).mean()), 3)},
               "classes": UI, "models": out,
               "source": "recomputed from the notebook's probs_*.npy by scripts/build_metrics.py"}, f, indent=1)
print("ok:", len(out), "models,", len(y), "test images")
