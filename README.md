# Larynx Lens

**Three-class laryngeal lesion classification from contact-endoscopy narrow band images (CE-NBI), with Grad-CAM explanations and an out-of-class check.**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-2.22-FF6F00?logo=tensorflow&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.16%20CPU-EE4C2C?logo=pytorch&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white)
![Dataset](https://img.shields.io/badge/Dataset-CC%20BY%204.0-lightgrey)

Machine Learning practicum final exam (UAP), Informatics, Universitas Muhammadiyah Malang.

> **Medical disclaimer.** This is a course project. It is not a medical device and must not guide any clinical decision.

## Table of Contents

1. [Project Description](#1-project-description)
2. [Installation Steps](#2-installation-steps)
3. [Model Description](#3-model-description)
4. [Results and Analysis](#4-results-and-analysis)
5. [Live Demo Link](#5-live-demo-link)
6. [Web Application](#6-web-application)
7. [Repository Structure](#7-repository-structure)
8. [Notebook Map and Reproducibility](#8-notebook-map-and-reproducibility)
9. [Citation, References and License](#9-citation-references-and-license)

---

## 1. Project Description

### 1.1 Identity and quick links

| Item | Value |
|---|---|
| Student | Ahmad Nur Mu'minin |
| Student ID (NIM) | 202310370311089 |
| Dataset | [CE-NBI, Zenodo record 6674034](https://zenodo.org/records/6674034) |
| Training notebook | [`notebooks/UAP_ML_2027.ipynb`](notebooks/UAP_ML_2027.ipynb) |
| Results | [`results/`](results/) |

### 1.2 Background

Laryngeal cancer has a better outlook when it is found early. Narrow band imaging (NBI) makes the small blood vessels of the vocal fold mucosa stand out, and contact endoscopy (CE) magnifies them so their pattern can be read. Manual reading of those patterns is subjective, which motivated computer-based approaches [2], [3].

Two properties of the data shape this project:

- **Images come in groups.** One patient contributes many images. A random image-level split puts the same patient in training and test, which inflates the score [7]. Every split here is made per patient.
- **The classes are imbalanced.** Low-grade dysplasia has only 24 patients. Accuracy alone hides that, so macro-F1 and per-class recall are reported next to it.

### 1.3 Objectives

1. Compare one network trained from scratch with three pretrained networks on the same split.
2. Report accuracy, precision, recall, F1, training curves and confusion matrices.
3. Show where the models fail.
4. Serve the models in a Flask web app with upload and camera input, side-by-side answers from several models, Grad-CAM, a comparison page, and a check that turns away images that are not laryngeal NBI.

### 1.4 Dataset

| Item | Detail |
|---|---|
| Name | Contact Endoscopy – Narrow Band Imaging (CE-NBI) Data Set for Laryngeal Lesion Assessment |
| Source | https://zenodo.org/records/6674034 |
| Article | Esmaeili et al., *Scientific Data* 10, 2023 [1] |
| Size | 11,144 images from 210 adult patients |
| License | Creative Commons Attribution 4.0 International |

The dataset has histopathology, benign versus malignant, and leukoplakia annotations. The three classes below are this project's own grouping of the histopathology labels:

| Index | Class | Histopathology merged | Patients | Images |
|---|---|---|---|---|
| 0 | Benign (non-dysplasia) | polyps, nodules, Reinke's edema, other non-dysplastic lesions | 126 | 6,229 |
| 1 | Low-grade dysplasia | low-grade dysplasia (the dataset counts it as benign) | 24 | 1,428 |
| 2 | Malignant | high-grade dysplasia, carcinoma in situ, squamous cell carcinoma | 60 | 3,487 |

![Class distribution](results/distribusi_kelas.png)

### 1.5 Preprocessing and data split

- **Loading.** PIL, EXIF rotation, RGB, resize to 224 x 224 (bilinear). The web app repeats these steps.
- **Split.** `StratifiedGroupKFold` grouped by patient, seed 42. No patient is in two subsets.

| Subset | Patients | Benign | Low-grade | Malignant | Total |
|---|---|---|---|---|---|
| Train | 150 | 4,502 | 865 | 2,541 | 7,908 |
| Validation | 29 | 910 | 214 | 541 | 1,665 |
| Test | 31 | 817 | 349 | 405 | 1,571 |

- **Class balance.** Each training epoch draws 4,000 images per class, with replacement where a class has fewer. No files are added.
- **Online augmentation** (training only): horizontal and vertical flips, rotation 0.08 turn, zoom 0.1, translation 0.05, brightness 0.2, contrast 0.2.

---

## 2. Installation Steps

Requirements: Python 3.12, Git, Git LFS, and optionally Docker.

```bash
git clone https://github.com/MipowGITHUB/uap-ml-lesi-laring-cenbi.git
cd uap-ml-lesi-laring-cenbi
git lfs pull

python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python app.py          # http://127.0.0.1:7860
```

With Docker:

```bash
docker compose up -d --build      # http://127.0.0.1:7860
```

The camera works only on `localhost` or HTTPS.

---

## 3. Model Description

```mermaid
flowchart LR
  A[Image] --> B[EXIF, RGB, 224 x 224]
  B --> C{Looks like laryngeal NBI?}
  C -- no --> D[No prediction]
  C -- yes --> E[One or more chosen models]
  E --> F[Class probabilities]
  E --> G[Grad-CAM, Keras models]
```

| Model | Type | Parameters | Training | Epochs run |
|---|---|---|---|---|
| Custom CNN | From scratch | 423,139 | Adam 1e-3, up to 60 epochs | 25 |
| ResNet50V2 | ImageNet transfer | 23,570,947 | Head 1e-3 (15), then last 20 layers 1e-5 (30) | 26 |
| EfficientNetB0 | ImageNet transfer | 4,053,414 | Same as ResNet50V2 | 29 |
| YOLOv8s-cls | ImageNet transfer | 5,084,579 | Freeze 9, 1e-3 (15), then freeze 5, 1e-5 (30) | 44 |

All use batch size 32 and early stopping with patience 10.

**Custom CNN.** Four blocks (32, 64, 128, 256 filters) of Conv2D, batch normalization, ReLU and max pooling, then global average pooling, dropout, a 128-unit dense layer and a 3-way softmax.

**Keras transfer models.** The backbone is frozen while a new head (global average pooling, dropout 0.5, softmax) trains, then the last 20 layers are opened with batch normalization kept frozen. Loss is categorical cross-entropy with label smoothing 0.1. Validation macro-F1 drives early stopping and the learning-rate schedule.

**Grad-CAM.** Available for the three Keras models. It shows which areas raised the predicted class score. It does not mark where a lesion is.

**Out-of-class check.** The Mahalanobis distance of the 1,280 pooled EfficientNetB0 features from the training images, with the threshold at 1.2 times the largest validation distance, plus a rule that rejects near-uniform images.

| Set | Images | Rejected |
|---|---|---|
| Real CE-NBI, validation and test | 3,236 | 0% |
| General photos (Imagenette) | 300 | 100% |
| Random noise | 100 | 100% |
| Single-color images | 100 | 100% |

The 1.2 margin was picked by hand. The first threshold tried (99th percentile) rejected 10.4% of real test images ([report](results/experiments/ood_report.json)). No endoscopic images of other organs were tested. Screenshots with a wide border around the image are usually rejected, so crop them first.

---

## 4. Results and Analysis

Test set: 1,571 images from 31 patients. Source: [`data/metrics_web.json`](data/metrics_web.json).

### 4.1 Model comparison

| Model | Accuracy | Macro-F1 | F1 per patient | Recall Benign | Recall Low-grade | Recall Malignant | Analysis |
|---|---|---|---|---|---|---|---|
| Custom CNN | 0.595 | 0.559 | 0.704 | 0.677 | 0.470 | 0.536 | Weakest per image. Its largest error is Benign called Malignant (189 images), while it finds more Low-grade images than the others. |
| ResNet50V2 | 0.670 | 0.602 | 0.615 | 0.856 | 0.430 | 0.504 | Strong on Benign. Low-grade mostly goes to Benign (144) and Malignant often goes to Low-grade (133). |
| EfficientNetB0 | 0.661 | 0.578 | 0.640 | 0.879 | 0.436 | 0.415 | Best Benign recall among single models and worst Malignant recall: 166 Malignant images are called Low-grade. |
| YOLOv8s-cls | 0.694 | 0.629 | 0.688 | 0.853 | 0.364 | 0.659 | Best single model per image. It misses the most Low-grade images, and 355 of its 480 errors are high-confidence. |
| Mean of 4 models | 0.719 | 0.650 | 0.693 | 0.890 | 0.370 | 0.674 | Highest accuracy, but the gain is inside the noise of one split (see 4.4). |
| Always "Benign" | 0.520 | n/a | n/a | 1.000 | 0.000 | 0.000 | Reference floor. |

Differences under about 0.03 to 0.07 macro-F1 are within run-to-run noise on one split, so close rows are ties. The per-patient column rests on only 31 patients.

#### 4.1.1 Results per class

Test set: 1,571 images from 31 patients. Support is 817 Benign, 349 Low-grade and 405 Malignant images. Source: `results/reports/classification_report_*.csv`.

**Benign (non-dysplasia)**

| Model | Precision | Recall | F1 |
|---|---|---|---|
| Custom CNN | 0.733 | 0.677 | 0.704 |
| ResNet50V2 | 0.767 | 0.856 | 0.809 |
| EfficientNetB0 | 0.798 | 0.879 | 0.836 |
| YOLOv8s-cls | 0.766 | 0.853 | 0.807 |
| Mean of 4 models | 0.776 | 0.890 | 0.829 |

EfficientNetB0 has the best F1 among the single models. All three pretrained models stay above 0.80 F1, and the Custom CNN trails by about 0.10.

**Low-grade dysplasia**

| Model | Precision | Recall | F1 |
|---|---|---|---|
| Custom CNN | 0.521 | 0.470 | 0.494 |
| ResNet50V2 | 0.439 | 0.430 | 0.434 |
| EfficientNetB0 | 0.426 | 0.436 | 0.431 |
| YOLOv8s-cls | 0.626 | 0.364 | 0.460 |
| Mean of 4 models | 0.645 | 0.370 | 0.470 |

No model passes 0.50 F1. The Custom CNN has the best F1 and recall here, and YOLOv8s-cls has the best precision with the lowest recall. YOLOv8s-cls rarely predicts this class, but when it does, it is right more often.

**Malignant**

| Model | Precision | Recall | F1 |
|---|---|---|---|
| Custom CNN | 0.432 | 0.536 | 0.479 |
| ResNet50V2 | 0.642 | 0.504 | 0.564 |
| EfficientNetB0 | 0.535 | 0.415 | 0.467 |
| YOLOv8s-cls | 0.583 | 0.659 | 0.619 |
| Mean of 4 models | 0.629 | 0.674 | 0.651 |

YOLOv8s-cls has the best F1 and recall among the single models. ResNet50V2 has the best precision. EfficientNetB0 misses the most Malignant images.

#### 4.1.2 Strengths and weaknesses

| Model | Parameters | CPU latency per image | Strength | Weakness |
|---|---|---|---|---|
| Custom CNN | 423,139 | 62 ms | Smallest model, no pretrained weights, Grad-CAM available | Lowest accuracy (0.595), 189 Benign images called Malignant |
| ResNet50V2 | 23,570,947 | 273 ms | Highest Malignant precision (0.642), Grad-CAM available | Largest and slowest, Low-grade recall 0.430 |
| EfficientNetB0 | 4,053,414 | 115 ms | Best Benign F1 (0.836), Grad-CAM available | Lowest Malignant recall among pretrained models (0.415) |
| YOLOv8s-cls | 5,084,579 | 24 ms | Best accuracy (0.694) and macro-F1 (0.629) among single models, fastest, best Malignant recall (0.659) | Lowest Low-grade recall (0.364), no Grad-CAM, trained with a different pipeline |

Latency was measured on CPU with 300 test images.

#### 4.1.3 Fairness of the comparison

The three Keras models share one recipe: same augmentation, same balanced sampler, same callbacks and the same two-stage fine-tuning. They form a controlled comparison. YOLOv8s-cls runs through the Ultralytics pipeline, which differs in augmentation, sampling, early-stopping criterion, frozen depth and learning-rate schedule. Its lead over the Keras models therefore does not prove that the architecture is better. Differences among the pretrained models stay within run-to-run noise on one split (about 0.03 to 0.07 macro-F1).

### 4.2 Curves and confusion matrices

![Confusion matrices](results/confusion/confusion_semua_model.png)

| Custom CNN | ResNet50V2 |
|---|---|
| ![](results/curves/kurva_custom_cnn.png) | ![](results/curves/kurva_resnet50v2.png) |
| **EfficientNetB0** | **YOLOv8s-cls** |
| ![](results/curves/kurva_efficientnetb0.png) | ![](results/curves/kurva_yolov8s-cls.png) |

Classification reports per model are in [`results/reports/`](results/reports/).

### 4.3 Binary view: Malignant against the rest

| Model | Accuracy | Sensitivity | Specificity | AUC |
|---|---|---|---|---|
| Custom CNN | 0.699 | 0.536 | 0.756 | 0.768 |
| ResNet50V2 | 0.799 | 0.504 | 0.902 | 0.852 |
| EfficientNetB0 | 0.756 | 0.415 | 0.875 | 0.820 |
| YOLOv8s-cls | 0.791 | 0.659 | 0.836 | 0.832 |
| Mean of 4 models | 0.813 | 0.674 | 0.862 | 0.876 |
| Always "not Malignant" | 0.742 | 0.000 | 1.000 | n/a |

This merges Benign and Low-grade, so errors between them disappear. Published binary results on the same dataset (for example 82.33% image accuracy in [4], and other work in [5], [6]) use other splits, units and class groupings and are not directly comparable.

### 4.4 Accuracy improvement

A technique counts as an improvement only if mean macro-F1 over five patient-grouped folds rises by more than 0.04. The evidence below comes from one test split.

| Technique | Evidence | Verdict |
|---|---|---|
| Balanced batches, label smoothing, dropout | Used in every final model, no ablation | Part of the base recipe |
| Weighted ensemble of 3 Keras models | Macro-F1 0.639 against 0.602 for ResNet50V2 (+0.037); weights fitted on 4 low-grade patients | Not proven better |
| Mean of 4 models | Macro-F1 0.650 against 0.629 for YOLOv8s-cls (+0.021) | Not proven better |

### 4.5 Error analysis

- **Low-grade dysplasia is the hardest class.** Recall stays between 0.36 and 0.47. The class has 24 patients, 14 of them in training, and it sits between the other two.
- **Overfitting.** Training accuracy climbs far above validation accuracy for the Keras models. Opening all EfficientNetB0 layers pushed training macro-F1 near 1.0 while validation stayed near 0.5 ([plot](results/experiments/exp_a_overfit.png)).
- **Memorizing patients.** Features of the overfit model group by patient more than by class ([plot](results/experiments/exp_a_fitur.png)), so scores on new patients are much lower than on seen ones.
- **Misclassified images.** Galleries and CSV lists per model are in [`results/errors/`](results/errors/).

### 4.6 Limitations

- 210 patients from one dataset is a small base, and one patient can move a score a lot [8].
- No external center or different scanner was tested.
- The class grouping is ours, so numbers from other groupings do not apply.
- The out-of-class check does not recognize other endoscopic organs.

---

## 5. Live Demo Link

_https://larynx.amaddt.my.id/_

---

## 6. Web Application

| Dashboard | About |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![About](docs/screenshots/about.png) |
| **Demo** | **Compare** |
| ![Demo](docs/screenshots/demo.png) | ![Compare](docs/screenshots/compare.png) |

Images are processed in memory and not saved. The interface has light and dark themes and adapts to phones.

### 6.1 How to use the demo

1. **Add an image.** Open the Demo page, then upload, drop, paste (Ctrl+V) or take a photo. Without an image of your own, click a sample.
2. **Check the image.** Use a laryngeal NBI frame, JPG or PNG, under 8 MB. Crop away wide borders and menus.
3. **Pick models.** Tick one model for a single answer, or several to compare them. *Select all* ticks all four.
4. **Press Analyze and read the answers.** Each model's class, probabilities and time appear as soon as it finishes, with a line that says whether the models agree. *Show Grad-CAM* puts the heat maps of the Keras models side by side.

To add a model after a run, tick it and press Analyze again. Only the new model runs.

### 6.2 Sample images

These nine files are in [`static/samples/`](static/samples/) and can be clicked on the Demo page. The notebook drew them at random from the test set, three per class, so no model trained on these patients. They were not picked for good results.

| True class | Sample 1 | Sample 2 | Sample 3 |
|---|---|---|---|
| Benign | ![benign 1](static/samples/benign_1.jpg) | ![benign 2](static/samples/benign_2.jpg) | ![benign 3](static/samples/benign_3.jpg) |
| Low-grade dysplasia | ![low-grade 1](static/samples/low_grade_1.jpg) | ![low-grade 2](static/samples/low_grade_2.jpg) | ![low-grade 3](static/samples/low_grade_3.jpg) |
| Malignant | ![malignant 1](static/samples/malignant_1.jpg) | ![malignant 2](static/samples/malignant_2.jpg) | ![malignant 3](static/samples/malignant_3.jpg) |

Or generate your own image with [Larynx GAN](https://larynx-gan.streamlit.app/), save it, then upload it on the Demo page. Generated images are synthetic and have no true diagnosis.

What the deployed models answer (**bold** is correct):

| File | Custom CNN | ResNet50V2 | EfficientNetB0 | YOLOv8s-cls |
|---|---|---|---|---|
| `benign_1.jpg` | **Benign 0.86** | **Benign 0.95** | **Benign 0.69** | **Benign 0.83** |
| `benign_2.jpg` | **Benign 0.76** | **Benign 0.99** | **Benign 0.86** | **Benign 1.00** |
| `benign_3.jpg` | **Benign 0.82** | **Benign 0.95** | **Benign 0.86** | **Benign 0.99** |
| `low_grade_1.jpg` | Benign 0.58 | Benign 0.84 | **Low-grade 0.45** | Benign 1.00 |
| `low_grade_2.jpg` | **Low-grade 0.50** | **Low-grade 0.82** | **Low-grade 0.77** | Malignant 0.69 |
| `low_grade_3.jpg` | Benign 0.94 | Benign 0.93 | Benign 0.95 | Benign 1.00 |
| `malignant_1.jpg` | **Malignant 0.79** | **Malignant 0.61** | **Malignant 0.59** | **Malignant 1.00** |
| `malignant_2.jpg` | Low-grade 0.40 | **Malignant 0.73** | Benign 0.58 | Benign 0.86 |
| `malignant_3.jpg` | **Malignant 0.77** | **Malignant 0.89** | **Malignant 0.52** | **Malignant 1.00** |
| `not_larynx.png` (a chart) | Rejected | Rejected | Rejected | Rejected |

### 6.3 Frequently asked questions

**Which images can the models read?** Contact-endoscopy NBI images of the larynx, like the samples above. The models know three classes only.

**Why does my image get "No prediction"?** The image check found it too different from the training images. Ordinary photos are turned away, and so are most screenshots with a wide border. Crop to the endoscopy picture and try again.

**Why do the models disagree?** They have different designs and make different mistakes. Low-grade dysplasia is the hardest class (see [4.5](#45-error-analysis)).

**Which model should I pick?** YOLOv8s-cls has the highest single-model accuracy on the test set (0.694), but close scores count as ties. Select all four to see how much they agree.

**Does a high probability mean the answer is right?** No. YOLOv8s-cls is often very sure when it is wrong.

**Why is there no Grad-CAM for YOLOv8s-cls?** The app implements Grad-CAM for the three Keras models only.

**Why does the camera not open?** Browsers allow it only on `localhost` or HTTPS.

**Can I use this for a diagnosis?** No. It is a course project, not a medical device.

### 6.4 API

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | The web app |
| POST | `/api/predict` | `files` (1 to 8 JPG or PNG, 8 MB each) and `model` (`custom_cnn`, `resnet50v2`, `efficientnetb0`, `yolov8s_cls`). One model per request; the Demo page sends one request per model |
| POST | `/api/gradcam` | `file` and `model` (Keras models only) |
| GET | `/api/metrics` | Metrics written by the notebook |
| GET | `/healthz` | Health check |

---

## 7. Repository Structure

```text
.
├── app.py               # Flask routes and upload validation
├── inference.py         # model loading, preprocessing, prediction
├── gradcam.py           # Grad-CAM for the Keras models
├── ood.py               # out-of-class check
├── requirements.txt
├── Dockerfile   docker-compose.yml
├── models/              # deployed model files (*.keras via Git LFS)
├── data/                # metrics and split
├── results/             # curves, confusion matrices, reports, errors, experiments
├── notebooks/           # training notebook
├── scripts/             # rebuilds the comparison numbers
├── templates/  static/  # web pages, sample images in static/samples/
└── docs/screenshots/
```

---

## 8. Notebook Map and Reproducibility

| Notebook section | Content | Output |
|---|---|---|
| 1 to 4 | Setup, download, resize, EDA | cached arrays, figures |
| 5 to 7 | Patient split, class balance, data loader | `split.json` |
| 8 to 12 | Training of the four models | model files, curves, `probs_*.npy` |
| 13 to 16 | Calibration, 5-fold CV, comparison table, error analysis | `metrics.json`, error galleries |
| 17 to 18 | Sample images, inference copies | `models/deploy/` |
| 19 to 21b | Overfitting and recipe experiments | `models/exp/` |
| 21c to 21d | Out-of-class check, ensemble | `ood.npz`, `ensemble.json` |
| 22 | Confusion matrices, precision, binary view | figures |

Open the notebook in Google Colab with a T4 GPU. It saves to the Drive folder named in its first code cell. To refresh the comparison numbers from that folder:

```bash
python scripts/build_metrics.py <exported Drive folder>
```

Seed 42 is used for the split and training. GPU kernels still cause small differences between runs.

---

## 9. Citation, References and License

### Dataset citation

```bibtex
@dataset{esmaeili_cenbi_2022,
  author    = {Esmaeili, Nazila and Davaris, Nikolaos and Boese, Axel and Illanes, Alfredo and Friebe, Michael and Arens, Christoph},
  title     = {Contact Endoscopy -- Narrow Band Imaging (CE-NBI) Data Set for Laryngeal Lesion Assessment},
  year      = {2022},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.6674034}
}
```

### References

1. N. Esmaeili et al., "Contact Endoscopy – Narrow Band Imaging (CE-NBI) data set for laryngeal lesion assessment," *Sci. Data*, vol. 10, 2023. [doi](https://doi.org/10.1038/s41597-023-02629-7)
2. N. Esmaeili et al., "Laryngeal lesion classification based on vascular patterns in contact endoscopy and narrow band imaging: manual versus automatic approach," *Sensors*, vol. 20, no. 14, 4018, 2020. [doi](https://doi.org/10.3390/s20144018)
3. N. Esmaeili et al., "Deep convolution neural network for laryngeal cancer classification on contact endoscopy-narrow band imaging," *Sensors*, vol. 21, no. 23, 8157, 2021. [doi](https://doi.org/10.3390/s21238157)
4. H. Wang and L. Mainardi, "Medical imaging fusing vision transformer: laryngeal cancer screening with explanation," arXiv:2607.17789, 2026. [doi](https://doi.org/10.48550/arXiv.2607.17789)
5. H. Wang, Z. Xie, and L. Mainardi, "Radiomics-GenAI: a novel model for laryngeal lesion classification," *BMC Med. Imaging*, 2026. [doi](https://doi.org/10.1186/s12880-026-02963-3)
6. B. Kiani Kalejahi, A. Aziz, S. Khan, and M. Akhrorov, "Uncertainty-aware prediction across endoscopic domains: laryngeal narrow-band and gastrointestinal imaging," *Biomedicines*, vol. 14, no. 7, 1616, 2026. [doi](https://doi.org/10.3390/biomedicines14071616)
7. A. Apicella, F. Isgrò, and R. Prevete, "Don't push the button! Exploring data leakage risks in machine learning and transfer learning," *Artif. Intell. Rev.*, vol. 58, no. 11, 2025. [doi](https://doi.org/10.1007/s10462-025-11326-3)
8. G. Varoquaux and V. Cheplygina, "Machine learning for medical imaging: methodological failures and recommendations for the future," *npj Digit. Med.*, vol. 5, 48, 2022. [doi](https://doi.org/10.1038/s41746-022-00592-y)

### License

The dataset, and the dataset images shown under `results/` and `static/samples/`, are CC BY 4.0 by the authors above. The samples were resized to 224 x 224 and saved again as JPG. A license for the code has not been chosen yet.
