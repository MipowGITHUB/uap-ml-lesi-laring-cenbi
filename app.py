import io
import json
import os
import time

from flask import Flask, Request, jsonify, redirect, render_template, request

import gradcam
import inference

MAX_FILE = 8 * 1024 * 1024
MAX_FILES = 8


class MemoryRequest(Request):
    """Werkzeug spools uploads over 500 KB to disk. Keep them in memory instead."""

    def _get_file_stream(self, total_content_length, content_type, filename=None, content_length=None):
        return io.BytesIO()


app = Flask(__name__)
app.request_class = MemoryRequest
app.json.sort_keys = False
app.config["MAX_CONTENT_LENGTH"] = MAX_FILES * MAX_FILE + 1024 * 1024

with open(os.path.join(app.root_path, "data", "metrics.json")) as f:
    METRICS = json.load(f)
with open(os.path.join(app.root_path, "data", "metrics_web.json")) as f:
    COMPARE = json.load(f)
with open(os.path.join(app.root_path, "data", "tabel_peningkatan.json")) as f:
    IMPROVEMENTS = json.load(f)


class BadRequest(Exception):
    pass


@app.errorhandler(BadRequest)
def bad_request(e):
    return jsonify(error=str(e)), 400


@app.errorhandler(413)
def too_large(e):
    return jsonify(error="The upload is too large."), 413


@app.get("/")
def home():
    return render_template("index.html", cmp=COMPARE, improvements=IMPROVEMENTS)


@app.get("/<any(dashboard, about, demo, compare):page>")
def page(page):
    return redirect("/#" + page)


@app.get("/healthz")
def healthz():
    return jsonify(status="ok")


@app.get("/api/metrics")
def metrics():
    return jsonify(METRICS)


def read_upload(f):
    data = f.read()
    if len(data) > MAX_FILE:
        raise BadRequest(f"{f.filename}: larger than 8 MB.")
    try:
        return inference.read_image(data)
    except inference.BadImage:
        raise BadRequest(f"{f.filename}: not a readable JPG or PNG.")


@app.post("/api/predict")
def predict():
    files, model = request.files.getlist("files"), request.form.get("model")
    if model not in inference.MODELS:
        raise BadRequest("Unknown model.")
    if not 1 <= len(files) <= MAX_FILES:
        raise BadRequest(f"Send 1 to {MAX_FILES} images in the field 'files'.")
    images = [(f.filename, read_upload(f)) for f in files]
    results = []
    for name, im in images:
        t = time.perf_counter()
        r = inference.predict(im, model)
        results.append({"file": name, **r, "latency_ms": round((time.perf_counter() - t) * 1000)})
    return jsonify(results=results)


@app.post("/api/gradcam")
def explain():
    f, model = request.files.get("file"), request.form.get("model")
    if model not in inference.NETS:
        raise BadRequest("Grad-CAM works for the three Keras models only.")
    if f is None:
        raise BadRequest("Send one image in the field 'file'.")
    im = read_upload(f)
    r = inference.predict(im, model)  # the gate applies here too
    return jsonify(r if r["status"] == "rejected" else gradcam.explain(im, model))


if __name__ == "__main__":
    app.run(port=7860)  # development only, keep debug off
