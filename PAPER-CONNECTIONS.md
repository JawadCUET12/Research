# How the papers connect

Your nine papers form **three research tracks** joined by a few shared ideas. Study related papers together: once you know the first paper in a track, each later one is "the same system plus one new problem".

🎬 Animated map: [`animations/connections.html`](animations/connections.html)

```
TRACK A: Road-safety vision (SIU, with Khaled R. Ahmed)
  [09] 2021 chapter ──► [MS thesis] ──► [01] DDM 2023
   detect deer           detect + pose      detect + pose + direction

TRACK B: VLMs on drones (with Md Tahmid Rashid)
                       ┌──► [04] VMBES 2026 ──► [05] OASIS 2026
  [03] MAVREN 2025 ────┤     team belief map      + satellite prior, occlusion, EKF
   one drone runs      ├──► [06] PrivEdge-VLM 2026
   a VLM on board      │     what may leave the drone
                       └──► [07] RAI-CoS 2026
                             whom to trust, when, what to send

TRACK C: Security of AI systems
  [06] PrivEdge-VLM ──(trust boundaries, guardrails)──► [08] AgentGuard 2027
  [07] RAI-CoS ──(provenance, Bayesian trust, value of a message)──► [08] AgentGuard

SIDE PROJECT
  [02] MMTF-DES 2025: multimodal transformers (image + text). The VLM idea behind Track B.
```

---

## Track A: from "is there a deer?" to "where is it going?"

| | [09] Chapter (2021) | MS thesis (2021) | [01] DDM (2023) |
|---|---|---|---|
| Question | Is there a deer? | Is there a deer, and what is its pose? | Same, as a published two-stage system |
| Detector | YOLOv5 | YOLOv5 s/m/l | YOLOv5 s/m/l |
| Movement | none | DeepLabCut | DeepLabCut, direction from keypoints |
| Data | smaller set | grows | 1,063 images (381 dark, 228 multi-deer) |
| Headline | 99.3% mAP@0.5, 30 FPS | (slides) | 98.5% mAP@0.5, ~3 fps full pipeline |

**What carries over:** the YOLOv5 detector, the dataset and the motivation (Illinois DVC statistics, failure of signs and ADS).
**What each step adds:** the chapter can only say "deer present", which gives the same false-alarm problem as old sensor systems. DDM adds pose, so a warning can depend on whether the deer is heading toward the road.
**How to talk about it:** "My first paper built the detector; my thesis and DDM added a movement model on top. The trade-off we discovered is that pose is ~97% of the runtime."
**Why the mAP went down (99.3 → 98.5):** DDM's dataset is larger and harder, so the numbers aren't comparable.

**Bridge to Track B:** the same pattern (a cheap detector first, an expensive model only when needed) reappears in PrivEdge (YOLO detectors in front of the VLM) and in MAVREN's focus on edge compute budgets.

---

## Track B: VLMs on drones, one problem per paper

All five run on the **same platform** (quadcopter with a Jetson Orin NX), mostly with **VILA** models, evaluated with **ArduPilot SITL replay plus field tests**, and the same co-authors. Each paper takes the previous system and adds one real-world constraint.

| Paper | New question | New technique | What it reuses |
|---|---|---|---|
| [03] MAVREN | Can one drone run a VLM at all? | Block floating point, LUT arithmetic, branch-and-bound scheduling | — (foundation) |
| [04] VMBES | How do several drones share what they understand? | Calibrated log-odds belief map, top-K messages, bandwidth shadow price, MPC | On-board VLM (VILA), Jetson platform, HSEI baseline from MAVREN |
| [05] OASIS | Where should a drone look, given what it can actually see? | Satellite prior, ray-cast visibility, EKF, trace information gain | VMBES's "belief + information-gain planning" loop, now continuous and occlusion-aware |
| [06] PrivEdge-VLM | What is the drone allowed to send? | Risk scoring, semantic tokens, split routing, federated LoRA + DP, guardrails | On-board VLM; MAVREN's edge-vs-cloud resource thinking; VMBES's "send semantics, not pixels" |
| [07] RAI-CoS | Whom to trust and what to send over a bad network? | Beta reliability, OOSM replay, covariance intersection, Lyapunov queue, MAPPO | VMBES's value-of-information messaging and bandwidth budget, now with unreliable sources and delays |

### The ideas that thread through Track B
1. **Send meaning, not pixels.** VMBES sends belief cells; PrivEdge sends semantic tokens; RAI-CoS sends track digests. All three exist because raw video is too big or too private.
2. **Treat the model as a noisy sensor and keep a belief.**

   | Paper | Belief | Update |
   |---|---|---|
   | VMBES | Grid of class probabilities | Log-odds addition |
   | OASIS | Gaussian over building damage | EKF |
   | RAI-CoS | Target states + source reliability | IMM-EKF, Beta posterior, CI |

3. **Act where information is highest.** VMBES (entropy drop), OASIS (trace drop), RAI-CoS (entropy drop *at the receiver*, per byte).
4. **Enforce a budget with a price.**

   | Paper | Resource | Mechanism |
   |---|---|---|
   | MAVREN | Energy/latency | Weighted cost in branch and bound |
   | VMBES | Bandwidth | Lagrange multiplier, dual ascent |
   | PrivEdge | Latency, bandwidth, battery, leakage | Weighted objective + feasibility filter |
   | RAI-CoS | Bytes | Lyapunov virtual queue |

5. **Calibrate before you trust.** VMBES (Platt scaling of VLM scores), RAI-CoS (calibrated reliability; Brier/ECE), AgentGuard (detector α/β calibrated on held-out data).

### VMBES → OASIS in one sentence
"VMBES asks *which grid cells* are uncertain and plans to look there; OASIS asks *which buildings can actually be seen from where*, so the planner knows that looking at an occluded building teaches nothing."

### VMBES → RAI-CoS in one sentence
"VMBES assumes every drone's report is honest and on time; RAI-CoS drops both assumptions: sources can be biased, and messages arrive late, out of order, or twice."

---

## Track C: trust and security

| | [06] PrivEdge-VLM | [07] RAI-CoS | [08] AgentGuard |
|---|---|---|---|
| What can go wrong | Private data leaks | A source is wrong or biased | A message is malicious |
| Unit of decision | Image region | Report from a source | Message on a channel |
| Score | Risk score (logistic) | Beta reliability (5th percentile) | Bayesian taint (posterior + floor) |
| Tracks origin? | Trust boundaries per party | **Provenance/ancestry** to stop double counting | **Provenance label** for flow-wide revocation |
| Conservative rule | Higher risk never gets a weaker transform | Pessimistic percentile for new sources | Taint floor only rises |
| Action | Mask / tokenize / route | Reject / downweight / accept | Pass / redact / human gate / quarantine |
| Budget | Latency, bandwidth, energy, leakage | Bytes (Lyapunov) | Inspection compute (submodular placement) |

**The connection to say out loud:** "PrivEdge protects what goes *out* of the drone, RAI-CoS decides how much to trust what comes *in*, and AgentGuard does both for LLM agents: it labels where every message came from, scores how suspicious it is, and spends limited inspection where it helps most. Provenance and conservative Bayesian scores are the common tools."

---

## The side project: MMTF-DES

MMTF-DES fuses an image and text with vision-language transformers (ViLT, VAuLT). That is the same idea behind the VLMs in Track B, at a smaller scale and on social media instead of drones. Use it to show you understand how VLMs work inside (patch embeddings, joint attention, fusion), which helps when explaining MAVREN or PrivEdge.

---

## Suggested study order (paired)
1. [09] + [01] together (Track A).
2. [02] then [03] (how VLMs work, then how to fit them on a drone).
3. [04] then [05] (belief maps, then the continuous/occlusion version).
4. [04] then [07] (same messaging idea, now with untrusted, delayed sources).
5. [06] then [08] (privacy at the edge, then security for agents).

## Questions that span papers
- **"What's the common thread?"** Spending scarce resources where they buy the most information or safety, while modeling uncertainty honestly.
- **"How did your work evolve?"** From single-model detection (2021) to systems that combine perception, belief, planning and communication (2025–26), to securing AI systems (2027).
- **"Which technique do you reuse most?"** Bayesian belief tracking with information-driven decisions (VMBES, OASIS, RAI-CoS, AgentGuard).
- **"If you combined two papers?"** OASIS + RAI-CoS: occlusion-aware damage mapping by a team over a bad network. Or PrivEdge + AgentGuard: agentic drones whose agents mediate both privacy and prompt-injection risk.
