# DDM: Deer Detection and Movement using Deep Learning

> **Siddique, M. J., & Ahmed, K. R.** "DDM: Study of Deer Detection and Movement Using Deep Learning Techniques." *2023 IEEE 15th International Symposium on Autonomous Decentralized Systems (ISADS)*. DOI: 10.1109/ISADS56919.2023.10091943
> Also your **MS thesis** (SIU, defended 11/01/2021) and builds on your **2021 Springer chapter** "Deep Learning Technologies to Mitigate Deer-Vehicle Collisions" (in *Deep Learning and Big Data for Intelligent Transportation*, pp. 103–117).
>
> **Your role:** first author. You built the dataset, trained the YOLOv5 models, built the DeepLabCut movement model, and ran all experiments. Advisor: Dr. Khaled R. Ahmed.

🎬 **Animation:** [`animations/ddm.html`](../animations/ddm.html)

---

## 1. Pitch it

**30 seconds:** Deer-vehicle collisions kill people and cost billions. Existing roadside animal-detection systems use sensors like infrared or radar and give lots of false alarms. I built a two-stage deep learning pipeline. First, YOLOv5 finds deer in each video frame. Then a DeepLabCut pose model tracks eight keypoints on the deer's legs to decide whether the deer is still or moving toward the road. The detector reached about 98.5% mAP@0.5 and 99.2% precision, running at about 7 to 12 ms per frame. The full pipeline runs at about 0.31 s per frame on 720p video.

**2 minutes (add):** I collected a 1,063-image deer dataset from the Missouri camera-trap set, public videos, Google images and my own footage around Jackson County, Illinois. 381 images are at night and 228 have several deer. I trained YOLOv5 small, medium and large. Medium gave the best mAP and recall, and small gave the best speed and size (14.4 MB). For movement I labelled 79 frames with 8 leg keypoints (top and bottom of each leg) and fine-tuned a ResNet-50/101 DeepLabCut model. A trick that helped speed was running the pose model only on frames where YOLO had found a deer, not on every frame.

---

## Practical use case
**Deer-warning system at a highway hotspot.** IDOT knows which stretches of Illinois roads have the most deer crashes (Jackson County is one). A pole-mounted camera with a small edge computer runs the detector on every frame. When a deer is detected, the movement model checks whether it is heading toward the lanes. If it is, a flashing "DEER CROSSING NOW" sign lights up 200–300 m upstream, or a connected-vehicle message reaches cars nearby. Because the sign only flashes when a deer is actually there and moving toward the road, drivers don't learn to ignore it, which is the main reason static signs fail.

## Main drawback to raise yourself
**It is too slow and too daylight-dependent to be a real-time safety system yet.** The pose model takes about 0.3 s per frame at 720p and 1.2 s at 1080p (about 97% of the pipeline time), so the full system runs at roughly 1–3 fps. A car at 100 km/h travels 9–28 m between frames. On top of that, the system uses an RGB camera, while most deer crashes happen at dusk, dawn and night. A deployable version needs a thermal camera and a lighter pose model (or tracking across frames instead of pose on every frame).

## Related papers
- **Builds on [09] the 2021 chapter** ([guide](09-DVC-chapter-2021-deer-vehicle-collisions.md)): same YOLOv5 detector and motivation; DDM adds the DeepLabCut movement model and a larger, harder dataset (why mAP drops from 99.3% to 98.5%).
- **Same pattern later in [06] PrivEdge-VLM** ([guide](06-PrivEdge-VLM-privacy-preserving-edge.md)) and **[08] AgentGuard** ([guide](08-AgentGuard-zero-trust-LLM-agents.md)): a cheap detector runs first, the expensive model only when needed.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem and motivation

- Illinois saw **16,213 deer crashes in 2019**: 604 injuries and 4 deaths. Deer crashes are about 4.9% of all crashes in Illinois (2018). Crash costs in Illinois rose from **$7.7B to $8.8B** (2016–2018).
- About **2.1M insurance claims** a year for animal collisions, and **67% involve deer**.
- Existing mitigations:
  - **Animal-based:** fences and wildlife crossings. Fences plus crossings cut roadkill by about 83%, but they're expensive and not always possible.
  - **Roadway-based:** warning signs (drivers get used to them) and animal detection systems (ADS) using IR, microwave, laser or radar. ADS cut roadkill by about 57%, but they have false negatives and false positives and "should be considered experimental" (Huijser).
  - **Vehicle-based:** in-car sensors.
- **The gap:** no prior work did both (a) deer detection in real road scenes and (b) deer *movement* detection. Pose-estimation tools (DeepLabCut, LEAP, DeepPoseKit) had been used mostly in the lab.

## 3. Contributions

1. A **new deer-on-road image dataset** (1,063 images, day and night, single and multiple deer).
2. A **Detection Model (DM)**: YOLOv5 (s/m/l) trained to detect deer in dynamic scenes.
3. A **Movement Model (MM)**: DeepLabCut pose estimation on deer legs to tell whether a deer is **static or moving**.
4. A **combined DDM pipeline** where DM gates MM, so pose runs only on deer frames. This speeds things up.

## 4. Method, step by step

```
Video frame ──► [DM: YOLOv5] ──deer found?──► crop/select frames ──► [MM: DeepLabCut ResNet-50]
                    │ no                                                   │
                    ▼                                                      ▼
                 skip frame                          8 leg keypoints + likelihood per frame
                                                                           │
                                                     likelihood/trajectory change > 0.2 ⇒ MOVING
                                                     else ⇒ STATIC
```

### Module 1: Detection Model (YOLOv5)
- **Why one-stage?** Two-stage detectors (Faster R-CNN: RPN, then RoI pooling, then classify) are more accurate but slower. One-stage detectors (YOLO, SSD) predict boxes directly, so they're fast enough for roadside real-time use.
- **YOLO basics:** split the image into an *m×m* grid. Each cell predicts boxes (x, y, w, h, confidence). Confidence = Pr(object) × IoU(pred, truth).
- **YOLOv5 parts:**
  - **Backbone: CSP** (Cross-Stage Partial, DenseNet-style). It reuses features and cuts parameters.
  - **Neck: PANet** feature pyramid, so it finds near (large) and far (small) deer.
  - **Head:** class probabilities, objectness and boxes.
  - **Activations:** Leaky ReLU in hidden layers and Sigmoid at the output.
- **Loss:** compound loss = box regression + objectness + class. Objectness and class use **BCEWithLogitsLoss**, which combines sigmoid and BCE with the log-sum-exp trick for numerical stability.
  `l_n = −w_n [ y_n·log σ(x_n) + (1−y_n)·log(1−σ(x_n)) ]`
- **Post-processing:** drop boxes with confidence < 0.5, then **Non-Max Suppression (NMS)** removes duplicate boxes.
- **Training (thesis):** batch 16, **1,200 epochs**, learning rate 0.01, **SGD**. Augmentation: scale 0.5, shear 0.5, rotate 0.1, flip 0, **mosaic 1.0** (4 images tiled, so it learns deer at different sizes and positions). Split 80/10/10 (851/106/106). Labelled with **LabelImg**.

### Module 2: Movement Model (DeepLabCut)
- **DeepLabCut (DLC)** = transfer learning on top of DeeperCut. An ImageNet-pretrained **ResNet** backbone is fine-tuned to output a heatmap per keypoint. It needs very few labelled frames (around 100–200).
- **Keypoints (8):** leg1t, leg1b, leg2t, leg2b, leg3t, leg3b, leg4t, leg4b (top and bottom of each leg).
- **Data:** 4 fixed-camera videos (25–30 fps, 720×720 to 1176×1080). **79 labelled frames.**
- **Training:** ResNet-50 and ResNet-101, Adam, batch 8, **20k iterations** (50k when batch was reduced for memory), checkpoint every 5k.
- **Decision rule:** plot keypoint trajectories and per-frame **likelihood**. The cut-off is **0.2**. If the likelihood/trajectory stays flat under 0.2, the deer is static. Changes above 0.2 mean it's moving. Example: in the 110-frame video the deer moved *toward the road* in frames 36–46 and *away* in frames 58–82.

### Pipeline speed trick
Shrinking the video speeds up DLC but loses accuracy. Instead, **run DLC only on frames where YOLO found a deer**. Deer stay at full resolution, but fewer frames get analyzed.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#01-ddm)

| Term | Plain meaning |
|---|---|
| **DVC / AVC** | Deer-vehicle / animal-vehicle collision |
| **ADS** | Animal Detection System: roadside sensors that flash warnings |
| **One-stage vs two-stage detector** | Predicts boxes in one pass (YOLO, SSD) vs proposes regions first, then classifies them (Faster R-CNN) |
| **YOLOv5** | "You Only Look Once" v5 (Ultralytics, PyTorch). Comes in s/m/l/x sizes |
| **CSPNet** | Cross-Stage Partial network: splits the feature map so gradients flow better and there's less compute |
| **PANet** | Path Aggregation Network: adds a bottom-up path to the FPN for better multi-scale features |
| **Mosaic augmentation** | Tiles 4 training images into one, so it sees more objects and scales per batch |
| **IoU** | Intersection over Union of the predicted and true box. A TP needs IoU ≥ 0.5 |
| **NMS** | Non-Max Suppression: keeps the highest-scoring box among overlapping ones |
| **Precision / Recall** | TP/(TP+FP) and TP/(TP+FN) |
| **mAP@0.5** | Mean average precision (area under the PR curve) at an IoU threshold of 0.5 |
| **mAP@0.5:0.95** | AP averaged over IoU thresholds 0.5, 0.55, … 0.95 (COCO-style, stricter) |
| **BCEWithLogitsLoss** | Sigmoid plus binary cross-entropy in one numerically stable op |
| **Pose estimation** | Predicting the 2D positions of body keypoints |
| **DeepLabCut** | Markerless pose-estimation toolbox (Mathis et al., 2018): transfer learning with a ResNet backbone |
| **ResNet-50/101** | Residual networks. Skip connections let very deep nets train |
| **Likelihood (DLC)** | DLC's confidence for each keypoint in each frame (the paper calls it a "p-value") |
| **Transfer learning** | Start from pretrained weights and fine-tune on a small dataset |

## 6. Experiments and results

**Hardware:** Intel i5-9400, 16 GB RAM, RTX 2060 SUPER 8 GB.

### Dataset (Module 1)
| Source | Images | Multi-deer | Dark |
|---|---|---|---|
| Missouri camera-trap | 474 | 30 | 289 |
| Public video frames | 388 | 133 | 76 |
| Jackson County (own) | 65 | 36 | 0 |
| Google "deer crossing road" | 136 | 29 | 16 |
| **Total** | **1,063** | **228** | **381** |

### Detection Model results (Table 3)
| Metric | YOLOv5s | **YOLOv5m** | YOLOv5l |
|---|---|---|---|
| Precision | 99.2% | 99.2% | 99.2% |
| Recall | 95.4% | **97.8%** | 97.2% |
| mAP@0.5 | 97.4% | **98.5%** | 97.19% |
| mAP@0.5:0.95 | **80.5%** | 80.43% | 78.6% |
| Inference (s/img) | **0.007** | 0.012 | 0.017 |
| Train time | 3h58m | 4h36m | 5h59m |
| Size | **14.4 MB** | 42.5 MB | 93.7 MB |

**How to read it:**
- Precision is the same everywhere (99.2%), so the models almost never raise false alarms. The difference is **recall**, meaning how many deer they *miss*.
- **Bigger isn't better here.** Large is worse than medium. With only about 1k images, the large model probably overfits.
- The big drop from mAP@0.5 (about 98%) to mAP@0.5:0.95 (about 80%) means the boxes find the deer but aren't pixel-tight. That's fine for a warning system.
- For an edge or roadside unit, **YOLOv5s** is the practical choice: 7 ms (about 140 fps) and 14 MB, with only 2.4 points less recall.

### Movement Model speed (Table 4, ResNet-50)
| Frame size | 720×720 | 720×720 | 1280×720 | 1176×1080 | 1920×1080 |
|---|---|---|---|---|---|
| s / frame | **0.29** | 0.30 | 0.505 | 0.80 | 1.21 |

Speed scales roughly linearly with the number of pixels.

### Full DDM pipeline (Table 5)
| Video | DM time/frame | MM time/frame | **Total/frame** |
|---|---|---|---|
| V1 (720²) | 0.012 s | 0.229 s | **0.313 s** |
| V2 | 0.014 | 0.301 | 0.315 |
| V3 | 0.008 | 0.493 | 0.501 |
| V4 | 0.014 | 0.771 | 0.785 |
| V5 (1080p) | 0.009 | 1.15 | 1.159 |

**Takeaway:** the detector is nearly free (about 10 ms). **The pose model is the bottleneck (about 97% of the time).** So the pipeline does about 3 fps at 720p. That works for an alert on a camera watching an approach zone, but it isn't full real-time video.

## 7. Limitations (know these before the interviewer does)

1. **Small dataset:** 1,063 images and only 79 pose frames from 4 videos. Results may not generalize. *Answer:* it's a proof of concept. The public datasets were added on purpose to reduce overfitting, and DLC is designed for small labelled sets.
2. **Number mismatch:** the abstract says **99.7% precision**, but Table 3 says **99.2%**. If asked, say Table 3 is the measured value and the abstract figure was a typo or an earlier run.
3. **"p-value" wording:** the 0.2 threshold is really on DLC's **likelihood/confidence**, not a statistical p-value. Say it plainly: "It's a likelihood cut-off we chose from the likelihood plots. A cleaner version would threshold keypoint displacement over time."
4. **The movement rule is a heuristic.** It's static vs moving with no direction or speed, and the threshold is tuned by eye. A better approach would compute keypoint velocity or optical flow, or use a temporal model (LSTM or a tracker such as DeepSORT) to predict *heading toward the road*.
5. **Not real-time end to end** (0.3–1.2 s/frame). Fixes: a lighter backbone (MobileNet DLC), TensorRT/FP16, running pose every N frames, or simple tracking between keyframes.
6. **Night/IR:** 381 dark images help, but there's no thermal data. Thermal cameras would be the next step.
7. **No warning module or field deployment yet.** That's listed as future work.

## 8. Likely interview questions

**Q1. Why YOLOv5 and not Faster R-CNN?**
One-stage detectors skip the region-proposal step, so they're much faster. A roadside system needs real-time speed on modest hardware. In the 2021 chapter we compared detectors, and YOLO gave the best speed with competitive accuracy. YOLOv5 is also in PyTorch, has s/m/l sizes and has strong built-in augmentation.

**Q2. Why did medium beat large?**
With about 850 training images, the large model has more capacity than the data supports and overfits slightly. Medium hits the right balance. It's a classic bias-variance tradeoff.

**Q3. Explain mAP@0.5 vs mAP@0.5:0.95.**
AP is the area under the precision-recall curve for one class. @0.5 counts a detection correct if IoU ≥ 0.5. @0.5:0.95 averages AP over 10 IoU thresholds, so it rewards tight boxes. Ours: about 98% vs 80%, so detection is excellent and localization is good but not pixel-perfect.

**Q4. What does mosaic augmentation do?**
It stitches 4 images into one with random ratios. The model sees more context, smaller objects and more deer per batch. It reduces the need for a large batch and helps detect partial or small deer.

**Q5. How does NMS work?**
Sort boxes by confidence. Keep the top one and delete any other box with IoU > threshold against it. Repeat.

**Q6. Why BCE-with-logits instead of softmax cross-entropy?**
YOLOv5 treats objectness and class as independent binary predictions (multi-label friendly). Fusing the sigmoid into the loss avoids log(0) problems.

**Q7. How does DeepLabCut work with only 79 labelled frames?**
Transfer learning. The ResNet is ImageNet-pretrained. DLC adds deconvolution layers that output a score map per keypoint, plus location refinement. Only a small labelled set is needed to fine-tune it.

**Q8. How do you decide "moving"?**
We track the 8 leg keypoints across frames and look at DLC's per-frame likelihood and trajectory. A change above a 0.2 cut-off means the pose is changing, so the deer is moving. *Improvement:* threshold on keypoint displacement in pixels per frame, normalized by box size, and add direction relative to the road.

**Q9. Why not just use frame differencing or optical flow for motion?**
The camera may be on a moving vehicle, so the whole scene moves. Background subtraction breaks with a moving camera, wind in vegetation and lighting changes. Pose-based motion is tied to the animal itself.

**Q10. What's the bottleneck and how would you make it real-time?**
DLC pose (about 97% of the time). Run it only on YOLO-positive frames (we did this), crop to the box, use a MobileNet backbone, export to TensorRT with FP16/INT8, and run pose every k frames with a tracker in between.

**Q11. How would you deploy this?**
On a roadside camera with a Jetson-class edge device. YOLOv5s runs continuously, and the pose model runs only when a deer is detected. The output triggers a flashing sign or V2X alert to vehicles. You'd also want thermal for night and a false-alarm budget so drivers don't learn to ignore it.

**Q12. Precision is 99.2%. Is that suspicious?**
It's high because it's one class with a clear object, and the test split comes from the same sources as training. That's possible leakage from similar video frames. A fairer test would hold out whole videos or locations. I'd mention that as a limitation.

**Q13. What would you do differently today?**
Use a newer detector (YOLOv8/v11 or RT-DETR) and a temporal model for heading. Add thermal data, use a larger and location-held-out test set, and report FPS on an edge device.

**Q14. Precision vs recall: which matters more here?**
Recall. Missing a deer can be fatal. Some false positives are tolerable, but too many make drivers ignore warnings. So tune the threshold for high recall and an acceptable false-alarm rate.

## 9. Cheat sheet
- 1,063 images, 381 night, 228 multi-deer. 80/10/10 split.
- YOLOv5 s/m/l → **m best: 98.5 mAP@0.5, 97.8 recall**. **s fastest: 7 ms, 14.4 MB**. Precision 99.2% for all.
- DLC: ResNet-50/101, 8 leg keypoints, 79 frames, 20k iterations, threshold 0.2.
- Pipeline: **0.313 s/frame at 720p**, 1.16 s at 1080p. Pose is the bottleneck.
- Training: SGD, lr 0.01, batch 16, 1,200 epochs. RTX 2060S.
