# Deep Learning Technologies to Mitigate Deer-Vehicle Collisions (Springer chapter, 2021)

> **Siddique, M. J., & Ahmed, K. R.** "Deep Learning Technologies to Mitigate Deer-Vehicle Collisions." In *Deep Learning and Big Data for Intelligent Transportation: Enabling Technologies and Future Trends*, Studies in Computational Intelligence vol. 945, Springer, pp. 103–117. First online 11 April 2021. DOI 10.1007/978-3-030-65661-4_5. About 7 citations.
>
> **Your role:** **first author** (with your MS advisor). This is your first publication and the seed of the whole deer line (chapter → MS thesis → DDM at ISADS 2023).
>
> ⚠️ **Source note:** the full chapter is paywalled and wasn't in the project files. This guide is built from the Springer abstract and keywords, its reference list, your website summary, and the overlapping material in your thesis and the DDM paper. **Skim your own copy of the chapter once** to confirm the dataset size and the exact training setup, since those may differ from DDM.

🎬 **Animation:** shares [`animations/ddm.html`](../animations/ddm.html) (the detection half).

---

## 1. Pitch it

**30 seconds:** Deer-vehicle collisions kill people and deer and cost billions in insurance claims. Fences, overpasses and warning signs are expensive or drivers stop noticing them, and classic animal-detection systems (infrared, radar) give false alarms and misses. We built an **intelligent deer detection system** with a camera and **YOLOv5** that spots deer in road scenes and warns the driver. It reached **99.3% mAP@0.5 and 78.4% mAP@0.5:0.95 at 30 FPS** on our test set.

**How it relates to DDM (say this proactively):** "The chapter answers *is there a deer?* DDM, two years later, adds *which way is it moving?* using DeepLabCut pose estimation, so the warning can depend on whether the deer is heading toward the road."

---

## Practical use case
**A low-cost camera alternative to fences on rural roads.** A county can't afford wildlife fences and overpasses on every road. It installs cameras at the top 10 crash locations, running the YOLOv5 deer detector on a small edge box. When a deer is in view, a roadside sign flashes or a message goes to connected cars. Because the detector runs at 30 FPS, the warning comes within a fraction of a second of the deer appearing.

## Main drawback to raise yourself
**Detection alone doesn't say whether the deer is a danger, and the data is small and daytime-heavy.** A deer grazing 30 m from the road and one stepping onto the lane trigger the same alert, which leads to false alarms and drivers learning to ignore the sign (the problem the chapter set out to solve). That motivated the movement model in DDM. The 99.3% mAP is on a small, same-source test split, so it is likely optimistic for new locations, night, rain or snow.

## Related papers
- **→ MS thesis → [01] DDM** ([guide](01-DDM-deer-detection-movement.md)): DDM keeps this detector and adds a DeepLabCut movement model, so warnings can depend on where the deer is heading.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem and motivation (numbers worth remembering)
- US: about 227 million vehicles on a 4-million-mile road system; animal-vehicle collisions have risen since the 1970s.
- Illinois 2019: **16,213 deer crashes**, 604 injuries, 4 deaths. Illinois ranks about 5th for animal-collision deaths. DVCs ≈ 4.6–4.9% of all Illinois crashes (2016–2018).
- Insurance: roughly 2 million animal-collision claims a year, about two-thirds involving deer (State Farm).
- **Existing mitigations and their weaknesses** (the chapter's literature review):
  | Approach | Problem |
  |---|---|
  | Fences + crossing structures | Very effective (≈83% fewer roadkill) but costly, terrain and land-ownership limits |
  | Vegetation clearing (≈40 m) | Maintenance-heavy, partial effect |
  | Static/animated warning signs | Drivers habituate and stop slowing down |
  | Animal Detection Systems (infrared, microwave, laser, Doppler radar, thermal) | ≈57% roadkill reduction, but false positives/negatives; "still experimental" (Huijser) |
  | GPS-based systems (advisor's camel-vehicle work) | Needs tagged animals |
  | **Vision + deep learning (this chapter)** | Cheap cameras, learns appearance, real-time |

## 3. Contributions
1. A **deer image dataset** of road-like scenes (camera traps, public videos, web images, local footage near Carbondale), annotated with bounding boxes.
2. Training and comparison of **YOLOv5** models for deer detection.
3. A proposed **driver-warning pipeline**: roadside or dashboard camera → YOLOv5 → alert.
4. A review of DVC mitigation strategies and deep-learning detectors.

## 4. Method

```
 camera frame ─► YOLOv5 (CSPDarknet backbone → PANet neck → 3-scale head)
             ─► boxes + "deer" confidence ─► NMS ─► if deer near road → warn driver
```
- **Why YOLO (one-stage)** instead of Faster R-CNN (two-stage)? One pass over the image, no region-proposal step, so real-time on modest GPUs. Two-stage detectors are often a bit more accurate on small objects but slower.
- **Why YOLOv5** (new in mid-2020)? PyTorch, easy training, s/m/l/x sizes, built-in **mosaic augmentation** and auto-anchor, fast convergence.
- **Transfer learning:** start from COCO-pretrained weights and fine-tune on the deer set (COCO has no "deer" class, but it has animals, so the low-level features transfer).

## 5. Results
| Metric | Value |
|---|---|
| mAP@0.5 | **99.3%** |
| mAP@0.5:0.95 (written "mAP@0.95" in the abstract) | **78.4%** |
| Speed | **30 FPS** |

**How to read it:**
- mAP@0.5 counts a detection correct if the box overlaps the ground truth by ≥ 50% IoU. mAP@0.5:0.95 averages over stricter IoU thresholds, so a ~21-point gap means the boxes find deer reliably but aren't pixel-tight. For a warning system, *finding* the deer is what matters.
- 30 FPS = standard video rate, so it's real-time.
- **Compare with DDM (2023):** mAP@0.5 there was 97.4–98.5% on a larger, harder 1,063-image set (many dark and multi-deer images). If asked why the later number is lower: "The DDM dataset was deliberately harder: 381 night images and 228 multi-deer images, so a slightly lower mAP on a tougher test set is expected. The numbers aren't directly comparable."

## 6. Keywords

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#09-2021-deer-vehicle-collision-chapter)
| Term | Meaning |
|---|---|
| DVC / AVC | Deer-vehicle / animal-vehicle collision |
| ADS | Animal Detection System: sensors that trigger flashing road signs |
| YOLOv5 | One-stage real-time detector (Ultralytics, PyTorch) |
| One-stage vs two-stage | Predict boxes directly vs propose regions then classify |
| mAP@0.5, mAP@0.5:0.95 | Mean average precision at IoU 0.5; averaged over IoU 0.5 to 0.95 |
| IoU | Intersection over union of predicted vs true box |
| NMS | Non-max suppression: remove duplicate boxes |
| Transfer learning | Fine-tune a model pretrained on a large dataset (COCO) |
| Mosaic augmentation | Stitch 4 images into one training sample (more context and scale variety) |

## 7. Limitations (be ready)
- **Small dataset** from a few sources; risk of overfitting and optimistic test numbers (same-distribution test split).
- **Night and weather:** RGB cameras struggle in darkness, and most DVCs happen at dawn, dusk and night. Thermal/IR cameras would help (future work).
- **Detection only:** no notion of direction or intent, which leads straight to DDM's movement model.
- **No field deployment:** speed measured on a desktop GPU, not an embedded roadside unit; the warning module was proposed, not tested with drivers.
- Single class (deer), so other animals (elk, moose) aren't handled.

## 8. Interview Q&A
**Q: What was the most important design decision?** Picking a one-stage detector so it runs in real time on cheap hardware. A warning that comes too late is useless.

**Q: How would you deploy it?** Roadside camera (ideally thermal) on a Jetson-class edge device at known DVC hotspots, triggering a flashing sign, or on-vehicle as part of ADAS. Use a small model (YOLOv5s) with TensorRT and INT8.

**Q: How would you cut false alarms?** Require detections over several consecutive frames, add a region of interest (only near the road), and use the movement model to warn only if the deer is approaching.

**Q: What would you do differently today?** Larger, more diverse data (night/thermal, multiple regions), a held-out location for testing generalization, newer detectors (YOLOv8+/RT-DETR), and a real field trial measuring driver response.

**Q: Why 99.3% here but ~98% in DDM?** Different, harder dataset in DDM (more night and multi-deer images); not directly comparable.

## 9. Cheat sheet
- Springer *Studies in Computational Intelligence* 945, pp. 103–117, April 2021, first author with Khaled R. Ahmed.
- YOLOv5 deer detector: **99.3% mAP@0.5, 78.4% mAP@0.5:0.95, 30 FPS**.
- Motivation: 16,213 Illinois deer crashes (2019); signs habituate, ADS unreliable, fences costly.
- Story: chapter (detect) → thesis → DDM (detect + movement with DeepLabCut).
