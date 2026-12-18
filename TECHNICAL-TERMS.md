# Technical terms, explained paper by paper

Each term has a plain-English definition, then **In this paper:** what role it plays. Terms that show up in several papers are explained once in "Shared terms" at the top. The short tables inside each guide are for quick review; this file is for understanding.

**Jump to:** [Shared](#shared-terms) · [01 DDM](#01-ddm) · [02 MMTF-DES](#02-mmtf-des) · [03 MAVREN](#03-mavren) · [04 VMBES](#04-vmbes) · [05 OASIS](#05-oasis) · [06 PrivEdge-VLM](#06-privedge-vlm) · [07 RAI-CoS](#07-rai-cos) · [08 AgentGuard](#08-agentguard) · [09 Chapter](#09-2021-deer-vehicle-collision-chapter)

---

## Shared terms

- **Vision-language model (VLM):** a model that takes an image plus text and produces text. An image encoder turns the picture into vectors, and a language model reads those vectors with the prompt. Examples: LLaVA, VILA, Qwen-VL, MiniCPM-V. **In these papers:** the "brain" on the drone in MAVREN, VMBES, OASIS and PrivEdge.
- **Edge computing / Jetson Orin NX:** running models on a small computer near the data (on the drone) instead of in the cloud. The Jetson Orin NX is NVIDIA's credit-card-sized module: 100 TOPS, 16 GB memory, about 10–40 W. **In these papers:** the hardware every drone paper targets.
- **Quantization (INT8, 4-bit, W4A16):** storing numbers with fewer bits. W4A16 means 4-bit weights and 16-bit activations. Fewer bits mean less memory and energy, at a small accuracy cost.
- **Precision, recall, F1:** precision = of the things I flagged, how many were right; recall = of the real things, how many I found; F1 = their harmonic mean. **Macro-F1** averages F1 across classes so rare classes count equally.
- **mAP (mean average precision):** the standard detection score. For each class, average precision over all confidence thresholds, then average over classes. **mAP@0.5** counts a box correct if it overlaps the truth by ≥ 50% (IoU ≥ 0.5); **mAP@0.5:0.95** averages over stricter overlaps.
- **IoU (intersection over union):** overlap area of two boxes divided by their combined area. 1 = perfect.
- **Bayesian update:** combine what you believed (prior) with new evidence (likelihood) to get an updated belief (posterior).
- **Entropy:** a number for how uncertain a probability is. For a yes/no belief it is highest at 50% and zero at 0% or 100%.
- **Information gain:** expected drop in uncertainty from making an observation. Used to decide where to look or what to send.
- **Receding horizon / MPC (model predictive control):** plan the next H steps, carry out only the first, then plan again with new information.
- **Ablation study:** remove one part at a time to show each part is needed.
- **Baseline:** an existing method you compare against.
- **ArduPilot SITL:** software-in-the-loop simulation of the real drone autopilot, so the same flight code runs in a simulator.

---

## 01 DDM

- **Deer-vehicle collision (DVC):** a car hitting a deer. About 16,000 a year in Illinois alone. **In this paper:** the problem being solved.
- **Object detection:** finding *what* is in an image and *where*, as boxes with labels and confidence scores. **In this paper:** module 1 finds deer.
- **One-stage vs two-stage detector:** two-stage detectors (Faster R-CNN) first propose candidate regions, then classify each. One-stage detectors (YOLO, SSD) predict boxes in one pass. One-stage is faster. **In this paper:** why YOLO was chosen for real-time roadside use.
- **YOLOv5 (s/m/l):** a popular one-stage detector in PyTorch, in small, medium and large sizes. Larger = more accurate in general, but slower. **In this paper:** medium was best; large overfit the ~1,000-image dataset.
- **Backbone / neck / head:** backbone extracts image features (CSPDarknet), neck mixes features from different scales (PANet), head outputs boxes.
- **Overfitting:** a model memorizes training data and does worse on new data. More parameters + little data = more risk. **In this paper:** explains why YOLOv5l scored below YOLOv5m.
- **Transfer learning:** start from a model pretrained on a large dataset (COCO) and fine-tune on your small one.
- **Pose estimation:** finding body keypoints (nose, ears, spine, tail) in an image. **In this paper:** module 2 uses keypoints to infer which way the deer faces and moves.
- **DeepLabCut (DLC):** an open-source tool for animal pose estimation built on a ResNet backbone, designed to work with a few hundred labeled frames. **In this paper:** the movement model.
- **ResNet-50:** a 50-layer convolutional network with "skip connections" that make deep networks trainable. **In this paper:** DLC's backbone.
- **DLC likelihood:** DLC's confidence for each keypoint (0–1). The paper calls it a "p-value", which is wrong statistically; call it confidence or likelihood.
- **Inference time / FPS:** time to process one frame; frames per second = 1 / time. **In this paper:** detection ~10 ms, pose ~300 ms+, so pose is the bottleneck.

---

## 02 MMTF-DES

- **Multimodal learning:** learning from more than one data type at once (here image + text).
- **Sentiment / emotion / desire:** three label sets of the MSED dataset. Sentiment = positive/neutral/negative; emotion = 6 classes (happy, sad, ...); desire = 7 human wants (family, romance, vengeance, curiosity, tranquility, social contact, none).
- **Transformer:** a neural network built on self-attention, where every token looks at every other token to decide what matters. Basis of BERT, ViT, GPT.
- **BERT / BERTweet:** BERT is a text transformer pretrained by predicting masked words. BERTweet is the same idea pretrained on 850M English tweets, so it understands slang, hashtags and emojis. **In this paper:** BERTweet is the text side of VAuLT.
- **ViT (Vision Transformer):** cut an image into patches (here 32×32 pixels), turn each patch into a vector, and feed them to a transformer like words.
- **ViLT:** a vision-language transformer with no CNN and no object detector: image patches and words go into one transformer together. Fast. **In this paper:** first of the two encoders.
- **VAuLT:** ViLT whose text input comes from a strong language model (BERTweet) instead of ViLT's own weak word embeddings. **In this paper:** second encoder; better on emotion and desire.
- **Pooler output / [CLS] token:** a single vector that summarizes the whole input, taken from the special first token. **In this paper:** each encoder gives a 768-d pooler vector.
- **Early vs late fusion:** early = concatenate the two vectors and let later layers learn the combination; late = process each separately, then combine. **In this paper:** early won by 1–4.6 F1 points.
- **Dropout / multi-sample dropout:** dropout randomly zeroes some features during training to reduce overfitting. Multi-sample dropout applies several different dropout masks to the same vector, runs each through the same classifier and averages the losses. **In this paper:** +1.7 macro-F1 on average.
- **Class imbalance:** some classes are much more common. "None" is 48% of desire labels, which is why macro-F1, not accuracy, is the main metric.
- **Fine-tuning:** continuing training of a pretrained model on your task.

---

## 03 MAVREN

- **SAR (search and rescue):** finding missing or trapped people; the application.
- **UAV / SBC:** unmanned aerial vehicle (drone); single-board computer (the Jetson).
- **Autoregressive generation:** the VLM produces one token at a time, each depending on the previous ones. Work per answer varies, which makes scheduling hard.
- **LSTM:** a recurrent network that keeps a memory across time steps. **In this paper:** summarizes several video frames in the visual encoder.
- **Attention (single-head):** learn a weight for each item and take a weighted average. **In this paper:** weights key frames into one context vector.
- **Floating point (mantissa, exponent):** a number stored as mantissa × 2^exponent. Mantissa = significant digits, exponent = scale.
- **Block floating point (BFP):** a group (block) of numbers shares one exponent, and each keeps its own short mantissa. Cheaper than full floating point, more accurate than plain integers when values vary in size. **In this paper:** module 2, with more mantissa bits for blocks with higher variance.
- **Lookup table (LUT):** precompute results (for example all small mantissa products) and read them instead of calculating. **In this paper:** module 3; up to 5× less energy.
- **Piecewise-linear approximation:** replace a curve (sigmoid, GELU) with a few straight segments. Error here ≤ 0.7%.
- **Task scheduling / assignment problem:** decide which task runs on which processor and when. NP-hard in general.
- **Branch and bound:** exact search over a tree of choices that skips (prunes) any branch whose best possible result can't beat the best solution already found. **In this paper:** module 4.
- **Weighted-sum scalarization / Pareto:** turn several goals (accuracy, energy, throughput) into one number with weights. Each weight choice gives one Pareto-optimal trade-off.
- **DVFS:** dynamic voltage and frequency scaling: lower the clock to save power.
- **TensorRT:** NVIDIA's optimizer that compiles a model into fast GPU kernels.
- **Thermal throttling:** a hot chip slows itself down, which hurt the baselines near 40 W.

---

## 04 VMBES

- **Semantic belief map:** a grid over the area where each cell stores probabilities like "P(collapsed structure here)". **In this paper:** the shared state all drones update.
- **Bernoulli observation model:** each class in each cell is either present or absent, and the VLM gives a probability for it.
- **Calibration (Platt scaling):** adjust a model's raw scores with σ(a·score + b) so that "70%" really means right 70% of the time. **In this paper:** makes VLM outputs safe to use in Bayesian updates.
- **Log-odds:** log(p / (1 − p)). With log-odds, a Bayesian update becomes simple addition. **In this paper:** fusing reports from several drones = adding numbers, in any order.
- **Critical classes / critical entropy:** the classes that matter most (human, collapsed structure, blocked road) and the total uncertainty about them. The objective is to shrink this.
- **Novelty score:** how far a cell is from cells recently reported by others, to avoid repeating what the team already knows.
- **Top-K communication:** send only the K highest-scoring cells, not the whole map or raw video.
- **Lagrange multiplier / shadow price:** the "price" of one more unit of a limited resource. **In this paper:** λ_B is the price of bandwidth; when the team uses too much, the price rises and drones send less.
- **Dual ascent:** update that price step by step: raise it when the limit is exceeded, lower it otherwise (never below zero).
- **Human-in-the-loop prior:** an operator's hint ("check this block") mixed into the belief as a soft virtual measurement.
- **T50 / T90 / early-hit:** time until 50% or 90% of critical assets are identified; fraction found in the first 20 s.
- **Lawnmower coverage:** flying back-and-forth stripes, the classic baseline.

---

## 05 OASIS

- **Nadir vs oblique imagery:** nadir = straight down (satellite, sees roofs); oblique = at an angle (drone, sees walls).
- **Damage severity (0–1):** a continuous score per building instead of a few discrete grades.
- **Prior from satellite:** the first estimate of each building's damage, with an uncertainty, before the drone flies.
- **Height field / DSM:** a map of surface height including buildings, built from satellite data.
- **Ray casting / line of sight:** draw a straight line from the camera to the building and check whether something taller blocks it. **In this paper:** decides which buildings are visible from each drone position.
- **Occlusion:** the target is hidden by something in front. **In this paper:** the key factor the planner models.
- **View-quality operator W = V·Q:** visibility × view quality (angle, distance, texture). Bad or blocked views count for almost nothing in the update.
- **Kalman filter / EKF:** keeps a Gaussian belief (mean + covariance) and updates it with each measurement. The extended version (EKF) handles nonlinear sensors by linearizing them with a Jacobian. **In this paper:** the belief over all buildings.
- **Covariance matrix Σ:** the uncertainties of all buildings and how they relate. Its **trace** (sum of the diagonal) is total uncertainty.
- **Jacobian:** how much the sensor output changes when the state changes a little. Computed by autodiff.
- **Kalman gain K:** how much to trust the new measurement vs the current belief.
- **A-optimal design / trace information gain:** pick the observation that reduces the trace of Σ the most. It can be computed before taking the picture. **In this paper:** how the drone scores candidate viewpoints.
- **Informative path planning (IPP):** choosing a route to gather the most information under a budget.
- **Structured prompting:** asking the VLM fixed, formatted questions (prior, visible damage, comparison, occlusion, final score) instead of free text, so outputs can be parsed reliably.

---

## 06 PrivEdge-VLM

- **PII (personally identifiable information):** anything that can identify a person: faces, plates, house numbers. **Residual PII** = what is still visible after protection.
- **Threat model:** who might attack, what they can see, and what is out of scope.
- **Honest-but-curious:** follows the protocol but tries to learn what it can from what it sees. **In this paper:** the edge server and federated server.
- **Trusted computing base:** the parts you must trust for security to hold. **In this paper:** the on-drone front end.
- **Risk score:** a logistic score combining privacy confidence, class sensitivity, identifiability, location and social context, minus mission relevance.
- **Mission relevance (ρ):** how much a region matters for the operator's question, from an MLP on SigLIP2 image-text embeddings.
- **SigLIP2:** an image-text embedding model; images and text land in the same vector space so similarity can be measured.
- **Deterministic semantic tokenization:** replacing a sensitive region with a fixed template like "3 persons near hazard" instead of letting a model describe it freely. Auditable and repeatable.
- **Split inference / split controller:** deciding where the reasoning runs (drone, edge, cloud) per query, under latency, bandwidth, battery and leakage limits.
- **Federated learning:** clients train locally and send only model updates, not data.
- **LoRA:** fine-tune a large model by learning small low-rank matrices added to its weights; cheap to train and to send.
- **Differential privacy (DP), ε and δ:** a guarantee that one client's data barely changes the output. Smaller ε = stronger privacy (ε ≤ ~8 is usually considered meaningful). **In this paper:** ε ≈ 32, weak, backed by empirical attacks.
- **Gradient clipping + Gaussian noise:** the DP recipe: limit each client's update size, then add noise.
- **RDP accountant:** a method to add up privacy loss over many training rounds.
- **Secure aggregation:** clients add random masks that cancel when summed, so the server sees only the total (simulated here).
- **Membership inference / embedding inversion:** attacks that guess whether a record was in training, or reconstruct an image from its embedding. Used here to measure leakage.
- **Guardrails:** filters on prompts and outputs, for example refusing "who is this person?".

---

## 07 RAI-CoS

- **Multi-target tracking:** estimating the positions of several moving objects over time.
- **Age of Information (AoI):** how old the newest information is, measured from when it was generated. **In this paper:** used but not trusted on its own: fresh is not the same as valuable.
- **IMM-EKF:** runs several motion models (straight, stop, accelerate, turn) in parallel and mixes them by how well each explains recent data.
- **Innovation / Mahalanobis gate:** innovation = measurement minus prediction. The Mahalanobis distance scales it by the expected uncertainty; reports outside the 99.5% χ² limit are rejected.
- **Beta reliability model:** a Beta(α, β) distribution over the probability that a source is right; confirmations add to α, failures to β. **In this paper:** kept per source and per context (range, visibility, motion).
- **5th percentile (conservative estimate):** use a pessimistic value of reliability, so new or rarely seen sources are not over-trusted.
- **Hierarchical shrinkage / forgetting factor:** sparse contexts borrow strength from broader ones; old evidence slowly fades (ρ = 0.995) so reliability can change.
- **Out-of-sequence measurement (OOSM):** a report that arrives after newer ones. **In this paper:** inserted at its generation time and the filter replays forward.
- **Provenance / ancestry:** which original observations a report contains, to stop double counting relayed information.
- **Covariance intersection (CI):** a fusion rule that never becomes overconfident even when you don't know how correlated two estimates are.
- **Value per byte:** expected uncertainty reduction *at the receiver* × delivery probability × urgency, divided by message size.
- **Lyapunov virtual queue / drift-plus-penalty:** a counter that grows when you send more than the budget; it raises the cost of sending, which enforces a long-run average limit (Neely's method).
- **MAPPO / CTDE:** multi-agent PPO reinforcement learning: a central critic during training, independent policies during flight.
- **GRU / set attention:** GRU = recurrent memory for when messages stop arriving; set attention handles a changing number of targets.
- **Tracking continuity, RMSE, GOSPA:** share of time each target is tracked; position error in meters; a multi-target error that also counts missed and false tracks.
- **SUMO / ns-3:** traffic simulator / network simulator used for evaluation.

---

## 08 AgentGuard

- **Multi-agent LLM system:** several LLM-based agents with different roles that message each other and call tools.
- **Prompt injection (direct / indirect):** text that hijacks an LLM's instructions, typed by the user (direct) or hidden in a document or web page it reads (indirect).
- **Agent contagion / AI worm:** an injected agent passes the malicious instruction to other agents, which spread it further.
- **Zero trust:** never trust a message because of where it comes from inside the system; verify every one (NIST SP 800-207).
- **Typed communication graph:** nodes are agents, tools, memories, humans and external inputs; edges are channel types (agent-to-agent, agent-to-tool, ...).
- **MCP / A2A:** Model Context Protocol (how agents call tools) and agent-to-agent message protocols; AgentGuard parses both.
- **Information-flow control (IFC) / labels:** attach labels to data that follow it everywhere and restrict where it can go.
- **Provenance label:** the set of sources whose content contributed to this message (set union).
- **Sensitivity lattice:** ordered levels (public < internal < secret); a message gets the highest level of its inputs (join).
- **Capability / least privilege:** what a message is allowed to trigger; intersected with each node's grant so it can only shrink.
- **Taint and noisy-OR:** taint = how suspicious a message is. Noisy-OR combines inputs as 1 − Π(1 − τᵢ): suspicious if any input is.
- **Bayesian taint update with (α, β):** α = detector true-positive rate, β = false-positive rate. A flag multiplies the odds by α/β (≈31); a pass multiplies by (1−α)/(1−β) (≈0.06).
- **Taint floor:** a second taint value that can only go up along a flow, so later mediators act on earlier suspicion.
- **Mediator / sidecar / Envoy / Istio:** a proxy placed next to every service (sidecar); Envoy is the proxy; Istio is the service mesh that injects it and enforces mTLS.
- **mTLS:** both ends of a connection prove their identity with certificates.
- **Quarantine / flow revocation:** stop the message, cancel its whole flow at every mediator, freeze the sender, alert a human.
- **Independent cascade model:** each edge independently passes the attack on with some probability.
- **NP-hard:** no known fast exact algorithm; proven here by reduction from maximum coverage.
- **Submodular function:** diminishing returns: adding an item helps less when you already have more. Greedy selection is then within (1 − 1/e) ≈ 63% of optimal.
- **CELF / lazy greedy:** a faster greedy that skips re-computing gains that can't be the best.
- **Knapsack budget:** items have different costs and must fit a total budget (vs choosing at most k items).
- **No-regret online learning / multiplicative weights:** an online method whose average performance approaches the best fixed choice in hindsight.
- **ASR, reach, FPR, utility:** attack success rate; share of sensitive sinks touched; false alarms on benign traffic; share of benign tasks completed.
- **Prompt-Guard / Llama-Guard:** Meta's small prompt-injection classifier and its LLM-based safety judge.
- **P99 latency:** the latency that 99% of requests stay under.

---

## 09 2021 deer-vehicle collision chapter

- **Animal Detection System (ADS):** roadside sensors (infrared, radar, laser, thermal) that turn on a warning sign when a large animal is near. Reduce roadkill but have false alarms and misses.
- **Habituation:** drivers stop reacting to signs they see all the time, which is why permanent deer signs lose effect.
- **Computer vision:** making computers understand images; here, finding deer in camera frames.
- **YOLOv5:** see DDM above.
- **mAP@0.5 vs "mAP@0.95":** the chapter's abstract writes "mAP@0.95"; it means mAP averaged over IoU 0.5 to 0.95 (stricter box accuracy). 99.3% vs 78.4%: deer are found reliably, but boxes aren't pixel-perfect.
- **30 FPS:** 30 frames per second, standard video rate, so real-time.
- **Mosaic augmentation:** combine four training images into one, giving the model more variety in scale and context from little data.
- **NMS (non-max suppression):** remove duplicate boxes on the same deer, keeping the most confident.
- **Test split:** images held back from training to measure accuracy; if they come from the same sources as training, results can be optimistic.
