# PrivEdge-VLM: Risk-Adaptive Privacy-Preserving Edge Vision-Language Analytics for UAVs

> **Rashid, M. T., & Siddique, M. J.** "PrivEdge-VLM: Risk-Adaptive Privacy-Preserving Edge Vision–Language Analytics for UAV-Assisted Cyber–Physical–Social Systems." *Computers* (MDPI) 15(8), 499, 2026. DOI 10.3390/computers15080499. Published 3 Aug 2026.
>
> **Your role:** 2nd of **two** authors, so you'll be expected to know it end to end. This is the **privacy and security** chapter of the UAV-VLM line.

🎬 **Animation:** [`animations/privedge.html`](../animations/privedge.html)

---

## 1. Pitch it

**30 seconds:** Drone cameras see faces, license plates and people's homes. If you ship raw frames to a cloud VLM, you leak all of that. If you just blur everything, you lose what the mission needs, like "is the road blocked?". PrivEdge-VLM decides **per region** how much to reveal. It scores each detected region's **privacy risk** against its **mission relevance**. It replaces sensitive regions with **deterministic semantic tokens** (e.g., "3 persons near hazard"). It then routes the query to the **cheapest route that's still safe**: on-drone, edge with tokens, edge with embeddings, sanitized cloud, or failover. Models are adapted with **federated LoRA plus differential privacy**, and a **guardrail** refuses identity questions. Compared with static blur, it **raised mission F1 from 0.802 to 0.835 and cut residual PII from 14.6% to 5.8%**. Unsafe answers dropped to **1.8%** (raw cloud: 36.5%), and bandwidth is **67 KB per query** (raw cloud: 720 KB).

**One-liner:** "Privacy for drone VLMs is a systems co-design problem: decide *what evidence* may cross each trust boundary and *where* reasoning happens, then attack every leakage channel to prove it."

---

## Practical use case
**City drone program that must comply with privacy law.** A city uses drones to check flooded streets and blocked roads. Frames contain faces, license plates and people's backyards, which falls under privacy regulations (GDPR in Europe, state laws in the US). With PrivEdge-VLM, the drone replaces each person with a token like "2 persons near flooded car" before anything leaves the aircraft. Easy questions are answered on board, harder ones go to the city's edge server as tokens, and nothing identifiable reaches the cloud. If an operator asks "who is that?", the guardrail refuses. Field models improve over time with federated learning without uploading raw images.

## Main drawback to raise yourself
**The formal privacy guarantee is weak.** Differential privacy is reported as ε ≈ 32 at δ = 1e-5. Values above roughly 8–10 give little formal protection, so the paper relies on empirical attack tests (membership inference, embedding inversion) to show low leakage. Also, privacy depends on the detector: a face the YOLO privacy detector misses (small, blurred, at night) is never masked, and residual PII is 5.8%, not zero. Secure aggregation is simulated, not run with real cryptography.

## Related papers
- **Builds on [03] MAVREN** ([guide](03-MAVREN-VLM-on-UAV-scheduling.md)): the on-board vs edge vs cloud resource trade-off, now with privacy leakage as a cost.
- **Shares with [04] VMBES** ([guide](04-VMBES-multi-UAV-semantic-belief.md)): send semantic summaries, not raw images.
- **Detector-first pattern** from [01] DDM ([guide](01-DDM-deer-detection-movement.md)): YOLO detectors gate the expensive VLM.
- **→ [08] AgentGuard** ([guide](08-AgentGuard-zero-trust-LLM-agents.md)): trust boundaries, risk scores, guardrails and "higher risk never gets weaker protection" reappear as AgentGuard's labels, taint and monotone floor.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem and threat model
- **Assets that can leak:** visual PII (faces, bodies, plates), location context, social activity, **embeddings** (inversion), **federated updates** (membership inference), **VLM outputs** (answering "who is this?") and **logs**.
- **Existing fixes fall short:**
  - Blur or downsampling destroys mission evidence.
  - Edge-only inference overruns compute.
  - Cloud inference leaks.
  - Federated learning alone still leaks through updates.
- **Trust boundaries:**

| Party | Trust level |
|---|---|
| On-board front-end | **Trusted computing base** |
| Passive network interceptor | Can observe traffic |
| Edge server | **Honest-but-curious** (its cache may be compromised) |
| Cloud | **Untrusted** for visual content |
| Federated server | Honest-but-curious, non-colluding |
| External aggregate observer | Target of membership-inference tests |
| Operator | Can try identity-seeking prompts |
| Insider | Can misuse logs |

- **Out of scope:** on-board compromise, poisoning or Sybil attacks, jamming, GNSS spoofing.

## 3. Formulation
- **Online controller:** max E[U − λ_p·Leakage − λ_t·Latency − λ_b·Bandwidth − λ_e·Energy], subject to leakage ≤ ε_p, latency ≤ τ_max, bandwidth ≤ β_max and energy ≤ η_max.
- **PUL score** (Privacy-Utility-Latency, used only for evaluation) = 0.35·Utility + 0.35·(1 − Leakage) + 0.15·(1 − Latency) + 0.10·(1 − Bandwidth) + 0.05·(1 − Energy).
  - Utility = mean(Macro-F1, mAP50–95, VQA).
  - Leakage = mean of 6 leakage metrics. AUCs are chance-centered as max(0, 2(AUC − 0.5)).
  - Costs are min-max normalized.

## 4. The six modules

```
Frame ─► (1) YOLOv12-S general detector (persons, vehicles, blockage, private zones)
       ─► YOLO11n privacy detector on expanded boxes (faces, plates, person regions, vehicle IDs)
       ─► (2) Risk map: R_i = σ(1.0·p + 1.2·s + 1.1·h + 0.8·ℓ − 0.9·ρ + 0.6·c)
              p=privacy conf, s=class sensitivity (face 1.0, plate .95, private zone .9, body .75, vehicle .55, road .2),
              h=identifiability, ℓ=location sensitivity, ρ=mission relevance (MLP on SigLIP2 + query), c=social context
       ─► (3) Deterministic tokenization with thresholds τp=0.60, τs=0.80, τu=0.50:
              R ≥ 0.8 & ρ < 0.5  → strong mask, privacy token only
              R ≥ 0.6 & ρ ≥ 0.5  → mission-aware semantic token (+ low-risk context)
              R < 0.6 & mission-critical → low-risk crop allowed
              identity-seeking prompt → ignore ρ, strong redaction
       ─► (4) Split controller: filter actions by feasibility (latency ≤1.5 s, frame ≤70 ms, ≤100 KB, battery ≥20%, leakage ≤ε)
              then argmax J(a)=Û − λL̂ − λT̂ − λB̂ − λÊ over {local_mini, edge_tokens, edge_embeddings, cloud_sanitized, local_failover}
       ─► (5) Federated LoRA: clip ‖Δw‖ ≤ C=1, add Gaussian noise share, pairwise masks (Bonawitz-style, simulated) cancel in sum
       ─► (6) Guardrails: prompt filter → JSON schema → output filter → human review for ambiguous cases; minimal audit log
```

- **Monotonicity property:** with mission relevance and resources held fixed, **higher risk can never pick a weaker transform or a less-trusted route**. Low-confidence detections, low light or blur use an expanded mask (8% → 15%) and the more protective option.
- **Why "deterministic"?** Template tokens are auditable and repeatable. You never ask a generative model to "describe without identifying," because it might hallucinate or leak.
- **Models:**

| Where | Model |
|---|---|
| On the drone | MiniCPM-V 4.6 GPTQ 4-bit on Jetson Orin NX 16 GB (336 px input, 64 tokens max, temperature 0) |
| Edge | Qwen2.5-VL-7B-AWQ |
| Cloud oracle | Qwen2.5-VL-72B |
| Embeddings | SigLIP2 |
| Audit only | SCRFD (faces) and PaddleOCR (plates) |

- **Federated settings:** Flower framework, 20 clients, 5 per round, 40 rounds. LoRA rank 8, alpha 16. AdamW 2e-4. **σ = 0.6 gives ε = 32.2 at δ = 1e-5** (RDP accountant, Poisson sampling q = 0.25).

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#06-privedge-vlm)

| Term | Meaning |
|---|---|
| **CPS / CPSS** | Cyber-Physical (-Social) System: sensing + compute + physical action (+ people) |
| **PII** | Personally Identifiable Information |
| **Trust boundary** | Where data passes from a party you trust to one you don't |
| **Honest-but-curious** | Follows the protocol but tries to learn from what it sees |
| **Split inference** | Run part of the model on the device and the rest remotely, sending intermediate features |
| **Embedding inversion** | Reconstructing the input image from its embedding. Measured with **SSIM** |
| **Membership inference attack (MIA)** | Guess whether a sample or client was in training. AUC 0.5 = chance |
| **Federated learning / FedAvg** | Clients train locally and the server averages updates |
| **LoRA** | Low-Rank Adaptation: train small low-rank matrices instead of full weights |
| **Differential privacy (DP)** | A formal bound (ε, δ) on how much one unit (here **one client**) changes the output |
| **Client-level DP** | The privacy unit is a whole client's update, not one image |
| **Clipping + Gaussian mechanism** | Bound each update's norm by C and add N(0, σ²C²). σ is the noise multiplier |
| **RDP accountant** | Rényi DP: tracks cumulative ε over rounds |
| **Secure aggregation (Bonawitz)** | Pairwise random masks cancel in the sum, so the server sees only the aggregate |
| **Guardrail** | Rule layer that blocks unsafe prompts and outputs |
| **GPTQ / AWQ** | Post-training 4-bit weight quantization methods |
| **SigLIP2** | Google's sigmoid-loss image-text encoder (CLIP-like) |
| **Bootstrap CI / Holm correction** | Resampling-based confidence intervals / multiple-comparison correction |

## 6. Experiments and results

**Data:**
- **VisDrone2019** and **UAVDT** for utility.
- **PP4AV** for face and plate privacy.
- **DOTA** for scale and orientation stress testing.
- **Staged non-human object protocol** (cones, fake plates, signs at 20/40/60 m) for policy and edge replay.
- No real people or plates in the staged data. Splits are scene- and site-disjoint, and adjacent frames stay in the same split.

**Rigor:**
- Annotation agreement: IoU 0.71, κ = 0.84 (regions) and 0.82 (events).
- 5 seeds, 95% bootstrap CIs, Holm correction.
- Latency measured over ≥ 500 frames and ≥ 200 queries.

### Main comparison (Table 4, key columns)
| Method | Macro-F1 | VQA | PII % ↓ | Plate OCR % ↓ | Unsafe % ↓ | KB/query ↓ | PUL ↑ |
|---|---|---|---|---|---|---|---|
| Raw-cloud oracle (not private) | **0.858** | **0.828** | 94.2 | 74.8 | 36.5 | 720 | 0.438 |
| Downsampling | 0.779 | 0.704 | 39.4 | 24.1 | 21.7 | 146 | 0.621 |
| Static blur + edge VLM | 0.802 | 0.731 | 14.6 | 12.8 | 18.9 | 118 | 0.699 |
| Local MiniCPM-V raw | 0.818 | 0.752 | 89.7 | 68.5 | 31.4 | 0 | 0.529 |
| Split raw embeddings | 0.820 | 0.771 | 55.6 | 42.6 | 24.8 | 96 | 0.646 |
| FedAvg-LoRA static privacy | 0.824 | 0.779 | 13.7 | 12.3 | 12.6 | 121 | 0.724 |
| PrivEdge without DP | 0.842 | 0.804 | 6.5 | 4.2 | 2.4 | 64 | 0.803 |
| **PrivEdge full** | 0.835 | 0.792 | **5.8** | **3.9** | **1.8** | 67 | **0.812** |

**Read:**
- **The full system keeps 97% of the oracle's F1 while cutting PII from 94% to 5.8%.**
- "Local raw" has zero bandwidth but still leaks (89.7% PII) through outputs and stored frames. Keeping data local isn't the same as keeping it private.
- Raw embeddings save bandwidth but are easy to invert (55.6% PII).

### Leakage under attacks (Table 6)
| Method | Face top-1 % | Face AUC | Inversion SSIM | MIA AUC |
|---|---|---|---|---|
| Raw cloud | 68.7 | 0.91 | – | 0.72 |
| Static blur | 13.2 | 0.58 | 0.27 | 0.64 |
| No DP | 5.9 | 0.52 | 0.15 | 0.62 |
| **Full** | **5.2** | **0.51** | **0.12** | **0.55** |

Denominators: 12,000 audited regions, 1,000 face probes, 2,000 plate tests, 1,000 adversarial prompts. For example, 696 of 12,000 regions leaked and 18 of 1,000 prompts got an unsafe answer.

### Edge deployment (Jetson Orin NX)
- **Front-end: 54.1 ms/frame (18.5 FPS).** Breakdown: YOLOv12-S 22.6 ms, YOLO11n 13.9 ms, tokenization 5.6 ms, capture 7.8 ms, guardrail 2.1 ms.

| Query path | Latency | Bandwidth | Energy | Peak memory |
|---|---|---|---|---|
| Edge-token path | **0.36 s** | 67 KB | **7.5 J** | 5.1 GB |
| Split raw embeddings | 0.39 s | 96 KB | 7.8 J | – |
| Local failover | 0.96 s | 0 KB | 22.5 J | 7.3 GB |

The **VLM runs per event or query, not per frame**. That's a key design point.

### DP trade-off
| σ | 0.3 | **0.6** | 1.0 | 1.4 |
|---|---|---|---|---|
| ε | 128.9 | **32.2** | 12.6 | 7.3 |

At σ = 0.6, MIA AUC drops from 0.62 to 0.55 and F1 only from 0.842 to 0.835.

### Ablation (remove one component)
| Removed | What changes |
|---|---|
| Semantic tokenization | **PII 5.8% → 18.4%**, PUL 0.812 → 0.701 |
| Mission relevance scorer | F1 0.835 → 0.801, VQA 0.792 → 0.732 (over-redaction) |
| Adaptive split | **Bandwidth 67 → 121 KB** |
| Guardrail | **Unsafe 1.8% → 22.7%**, utility barely changes |
| Second-stage privacy detector | PII 5.8% → 12.9% |
| DP and masking | MIA AUC 0.55 → 0.62 |

### Sensitivity and robustness
- Thresholds: F1 stays in 0.823–0.844 and PII in 4.2–8.6% across τ ranges. The method isn't fragile.
- Hard conditions: 60 m altitude → PII 8.6%. Low light → 9.4%. **Motion blur → 10.7%**, the worst case.
- **Failure modes:**

| Failure | Share of cases |
|---|---|
| Small distant faces missed | 22% |
| Generic answers | 16% |
| Over-redaction | 15% |
| Latency spikes | 14% |
| Partial plates | 12% |
| False refusals | 9% |

## 7. Limitations (be honest; interviewers in security will probe these)
1. **ε = 32 is a weak formal guarantee.** It's meaningful only for the stated unit and accountant. It does reduce empirical MIA, but don't call it "strong DP." Stronger noise (ε = 7) costs more utility.
2. **Secure aggregation is simulated**, not a production cryptographic protocol.
3. **The on-board front-end is trusted.** A missed detection means a leak (22% of failures are tiny faces at altitude).
4. No poisoning, Byzantine or collusion resistance.
5. Staged data has no real humans, so field privacy with real bystanders isn't proven.
6. **PUL weights are a design choice.** The authors show sensitivity over w ∈ [0.25, 0.45].
7. The inversion-SSIM reduction from DP isn't a formal guarantee for embeddings. DP protects *updates*, not transmitted features.

## 8. Likely interview questions

**Q1. Why not just blur faces and plates?** Uniform blur removes evidence the mission needs (people near a hazard, vehicle class, crowd size), and people stay recognizable from body, clothes and context. We tokenize: identity detail is removed but coarse semantics are kept. That's why F1 rose 0.802 → 0.835 *and* PII fell 14.6% → 5.8% vs static blur.

**Q2. Walk me through the risk score.** It's a logistic combination of detector confidence, class sensitivity (face 1.0, plate 0.95…), identifiability (size, sharpness), location sensitivity, social context, *minus* mission relevance. Two thresholds then pick strong mask vs semantic token vs crop. Identity-seeking prompts override relevance.

**Q3. What does differential privacy protect here, exactly?** One client's entire LoRA update per round. We clip each update to norm 1, add Gaussian noise (σ = 0.6) and account with RDP under Poisson sampling (q = 0.25, 40 rounds), which gives ε ≈ 32 at δ = 1e-5. It bounds what an observer of the aggregate learns about whether a client participated. It doesn't protect raw frames or VLM outputs, which is why those have their own layers.

**Q4. Isn't ε = 32 too large?** As a formal bound, yes, it's loose. In practice it cut membership-inference AUC from 0.62 to 0.55 at a 0.7-point F1 cost. We report the full σ–ε curve so a deployer can choose ε = 7 if they accept more utility loss. Layering defenses means we don't rely on DP alone.

**Q5. Why is split with raw embeddings risky?** Embeddings can be inverted. A white-box attacker trained on auxiliary pairs reconstructed images with SSIM 0.31 from raw embeddings, vs 0.12 with our sanitized path. Raw-embedding split also had 55.6% residual PII.

**Q6. How do you handle prompt-injection or identity-seeking prompts?** A deterministic prompt classifier before the VLM, a constrained JSON output schema, a post-generation filter and human review for ambiguous intent. Without the guardrail, unsafe responses jump from 1.8% to 22.7%.

**Q7. How does the router choose a path?** It removes infeasible actions first (latency > 1.5 s, > 100 KB, battery < 20%, leakage > budget), then maximizes utility minus weighted leakage, latency, bandwidth and energy. Usually that's the edge-token path (0.36 s, 67 KB). If nothing is feasible, it falls back locally.

**Q8. Biggest failure mode and fix?** Missed tiny faces at high altitude or with motion blur. Fixes: conservative person-region masking (mask the whole person if the face is uncertain), temporal consistency across frames, and operator review for high-risk low-confidence outputs.

**Q9. How does this relate to MAVREN and VMBES?** MAVREN handles *how fast and efficiently* a VLM runs on board. VMBES handles *what the fleet shares and where it flies*. PrivEdge handles *what evidence may leave the drone and where reasoning may happen safely*. Different control layers of the same system.

## 9. Cheat sheet
- 6 modules: **two-stage YOLO → risk map → deterministic tokens → split router → DP federated LoRA → guardrails**.
- Thresholds 0.60 / 0.80 / 0.50. Class sensitivity: face 1.0, plate 0.95.
- **F1 0.835, PII 5.8%, plate OCR 3.9%, unsafe 1.8%, 67 KB, 0.36 s, PUL 0.812.**
- DP: σ 0.6 → ε 32.2, MIA AUC 0.62 → 0.55. 20 clients, 5 per round, 40 rounds, LoRA r = 8.
- Ablations: no tokens → 18.4% PII. No guardrail → 22.7% unsafe. No split → 121 KB.
