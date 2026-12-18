# Your research story: interview prep across all papers

Read this first (15 minutes). It ties the nine papers into one story, gives you a role statement for each, and covers the cross-cutting questions interviewers ask regardless of which paper they pick.

---

## 1. The 60-second answer to "Tell me about your research"

> "I work on **making AI perception and reasoning work under real-world constraints**: limited compute, unreliable networks, privacy and adversaries.
>
> I started with **computer vision for road safety**: my MS work detected deer near roads with YOLOv5 and used pose estimation to tell which way they were moving, to warn drivers before collisions.
>
> Since then my main line has been **vision-language models on drones** for disaster response. First, making a VLM fit on a drone's edge computer at all (**MAVREN**: quantization, cheap arithmetic, scheduling). Then teams of drones sharing what they understand under bandwidth limits (**VMBES**), choosing where to fly using satellite priors and occlusion geometry (**OASIS**), protecting privacy when drones see people (**PrivEdge-VLM**), and tracking targets over lossy networks with sources you can't fully trust (**RAI-CoS**).
>
> Most recently I've applied the same systems thinking to **security for multi-agent LLM systems**: **AgentGuard** treats agent communication as a network, labels every message, and places inspection where it cuts the most attack spread. It's accepted at INFOCOM 2027."

**The thread that connects everything:** *spend scarce resources (compute, bandwidth, flight time, inspection budget) where they buy the most information or safety, and model uncertainty honestly.*

---

## 2. Timeline and role statements

| # | Paper | Venue | Your position | One-line role statement (edit to match what you actually did) |
|---|---|---|---|---|
| 09 | Deep learning to mitigate deer-vehicle collisions | Springer chapter, 2021 | **1st** of 2 | "I built the deer dataset and trained and evaluated the YOLOv5 detector." |
| 01 | DDM: deer detection and movement | IEEE ISADS 2023 (+ MS thesis) | **1st** of 2 | "I designed the two-stage pipeline, labeled data, trained YOLOv5 and DeepLabCut, ran all experiments." |
| 02 | MMTF-DES | Neurocomputing 2025 (~30 cites) | 5th of 5 | ⚠️ *Fill in:* e.g., "I contributed to ___ (experiments / analysis / writing)." |
| 03 | MAVREN | EAAI 2025 (~17 cites) | 2nd of 3 | ⚠️ *Fill in:* which module(s) or experiments you owned. |
| 04 | VMBES | IEEE SysCon 2026 | 2nd of 3 | ⚠️ *Fill in.* |
| 05 | OASIS | IEEE DCOSS-IoT 2026 | 2nd of 3 | ⚠️ *Fill in.* |
| 06 | PrivEdge-VLM | MDPI Computers 2026 | 2nd of **2** | ⚠️ *Fill in*, and expect deep questions. |
| 07 | RAI-CoS | MDPI Computers 2026 | 3rd of 3 | ⚠️ *Fill in.* |
| 08 | AgentGuard | arXiv 2612.17184, **INFOCOM 2027** | 2nd of **2** | ⚠️ *Fill in*, and expect the most questions. |

**Rule for multi-author papers:** always answer "what did *you* do?" with a concrete, honest sentence, then pivot to the part you know best. Never claim the whole paper.

---

## 3. How the papers build on each other

```
 Road-safety vision                 VLMs on drones (with M. T. Rashid)                     LLM-agent security
 ──────────────────                 ────────────────────────────────────                    ─────────────────
 2021 chapter ─► DDM 2023      MAVREN 2025 ─► VMBES 2026 ─► OASIS 2026                       AgentGuard 2027
 (detect)        (detect +     (one drone    (team shares   (satellite prior +
                  pose)         runs a VLM)   beliefs)       occlusion-aware EKF)
                                     │
                                     ├─► PrivEdge-VLM 2026 (what may leave the drone)
                                     └─► RAI-CoS 2026 (whom to trust, when, what to send)
 MMTF-DES 2025: side project in multimodal transformers (image + text fusion)
```

**Recurring techniques (great for "what's your toolbox?")**
| Technique | Where |
|---|---|
| Real-time detection (YOLO) | Chapter, DDM, PrivEdge |
| Vision-language models | MMTF-DES (ViLT), MAVREN, VMBES, OASIS, PrivEdge |
| Bayesian belief / filtering | VMBES (log-odds), OASIS (EKF), RAI-CoS (IMM-EKF, Beta, CI), AgentGuard (Bayesian taint) |
| Information-gain planning | VMBES, OASIS, RAI-CoS (value per byte) |
| Constrained optimization, duals, queues | MAVREN (branch and bound), VMBES (shadow price), RAI-CoS (Lyapunov), PrivEdge (constrained routing) |
| Submodularity and approximation | OASIS (mentions), AgentGuard (core) |
| Edge deployment (Jetson Orin NX) | MAVREN, VMBES, OASIS, PrivEdge, RAI-CoS |
| Privacy / security | PrivEdge (DP, federated), AgentGuard (zero trust, IFC) |

---

## 4. Numbers to memorize (one per paper)

| Paper | Headline |
|---|---|
| Chapter | 99.3% mAP@0.5, 30 FPS |
| DDM | YOLOv5m 98.5% mAP@0.5; pose model is ~97% of runtime (~3 fps at 720p) |
| MMTF-DES | Macro-F1 88.44 / 84.26 / 83.11 (sentiment / emotion / desire) |
| MAVREN | Up to +26% throughput, ~23–24% less energy, up to −13.5% latency |
| VMBES | 91% accuracy vs 86%; critical assets found ~28% faster |
| OASIS | 0.875 vs 0.825 accuracy (wide area) |
| PrivEdge | Residual PII 14.6% → 5.8% while mission F1 rises 0.802 → 0.835 |
| RAI-CoS | 85.7% vs 81.0% continuity with 26% fewer bytes |
| AgentGuard | Attack success 55.5% → 6.8%, +9 ms P99 |

---

## 5. Cross-cutting questions (with answer outlines)

**"Which paper are you proudest of?"** Pick **AgentGuard** (top venue, timely) or **DDM** (first-author, end to end). Say why in terms of impact and what you learned.

**"What's a weakness of your work?"** Be honest and specific:
- Much of the drone work is validated in replay simulation (ArduPilot SITL) plus limited field tests.
- Several papers use weighted-sum objectives with hand-set weights.
- Some numbers have inconsistencies (each guide lists them in "Limitations"). Say: "I noticed ___; if I revised it I'd ___."

**"How do you evaluate fairly?"** Strong baselines from recent literature, ablations that remove one component at a time, multiple seeds with confidence intervals (RAI-CoS, AgentGuard), and controls that isolate one factor (AgentGuard's Btw-Place).

**"Why VLMs instead of a detector?"** Detectors give labels; VLMs give *reasons* and answer open questions ("is the road passable?"). The cost is compute and hallucination, which is why we calibrate outputs (VMBES), treat them as noisy sensors in a filter (OASIS), and constrain them (PrivEdge tokens, guardrails).

**"How would you put this in production?"** Edge-first (Jetson), quantization (W4A16, INT8), TensorRT, monitoring and fallbacks (PrivEdge's failover route), and a human in the loop for high-stakes actions (VMBES hints, AgentGuard human gates).

**"How do you handle uncertainty?"** Calibration (Platt), Bayesian updates (log-odds, Beta, Kalman), conservative choices (RAI-CoS 5th percentile, AgentGuard's taint floor), and information gain to decide what to observe next.

**"What would you do next?"** Real deployments with partners (emergency management, DOTs), joint privacy-security for agentic drones (connect PrivEdge and AgentGuard), learning-based placement with guarantees, and tighter evaluation on real-world data.

**"Explain X to a non-expert."** Practice one analogy per paper:
- DDM: "a camera that spots a deer and sees which way it's facing."
- VMBES: "drones keeping a shared map of guesses and only gossiping about what's new."
- OASIS: "go look where you can actually see and where you're least sure."
- PrivEdge: "describe the scene without showing faces, and decide where to think."
- RAI-CoS: "know who to believe, put late news at the right time, only send what helps."
- AgentGuard: "tag every message with where it came from, and stop the whole chain at the first sign of trouble."

---

## 6. Before an interview (checklist)
- [ ] Fill in every ⚠️ role statement in section 2.
- [ ] Re-read the pitch (section 1) and cheat sheet (last section) of the 2–3 papers most relevant to the job.
- [ ] Play the matching animations once (about 3 minutes each).
- [ ] Read the "Limitations" section of each relevant guide so no weakness surprises you.
- [ ] Have one honest "what I'd do differently" per paper.
