# VMBES: Vision-Language-Guided Multi-UAV Framework for Bandwidth-Efficient Situational Awareness

> **Rashid, M. T., Siddique, M. J., & Shaqur, A.** *2026 IEEE International Systems Conference (SysCon)*, pp. 1–8. DOI 10.1109/SysCon66367.2026.11503574. About 2 citations.
>
> **Your role:** 2nd author. It follows directly from MAVREN: MAVREN makes a *single* drone able to run a VLM, and VMBES makes a *team* of such drones share what they understand cheaply.

🎬 **Animation:** [`animations/vmbes.html`](../animations/vmbes.html)

---

## 1. Pitch it

**30 seconds:** After an earthquake, several drones each see a piece of the puzzle: one sees a collapsed facade, one sees smoke, one sees motion. Streaming raw video to a ground station saturates the damaged network. In VMBES each drone runs a VLM **on board**, converts what it sees into **calibrated probabilities per grid cell**, and shares only the **few most informative cells** as tiny semantic messages. Everyone fuses these into a shared **Bayesian belief map**. Each drone then plans its next moves with a **receding-horizon controller** that maximizes entropy reduction minus energy and bandwidth cost. A **bandwidth "shadow price"** keeps the whole team under the link budget. Result: about 91% accuracy (vs 86% for the next best), **critical assets found about 28% faster (median 40 s vs 56 s)**, and the lowest energy and bandwidth.

---

## Practical use case
**A fire department's drone team after an earthquake.** Four drones take off over a damaged neighborhood. Each one runs a VLM on board and marks grid cells: "collapsed facade", "smoke", "person on roof". Instead of streaming video over the overloaded cellular network, each drone sends only a few hundred bytes about the most uncertain and new cells. The incident commander sees one shared map that fills in quickly, can tap a region ("check the school first") as a hint, and the drones re-plan to go there. Critical sites are found about 28% faster than with a raw-video system.

## Main drawback to raise yourself
**The math assumes each observation is independent, which drones looking at the same scene violate.** Log-odds fusion simply adds evidence. If two drones see the same smoke from similar angles, their reports are correlated, and adding them makes the map overconfident (double counting). The VLM's calibration is learned offline and may not hold in a new disaster type. The evaluation is mostly replay simulation plus small field tests, not a real disaster.

## Related papers
- **Extends [03] MAVREN** ([guide](03-MAVREN-VLM-on-UAV-scheduling.md)) from one drone running a VLM to a team sharing what it understands.
- **→ [05] OASIS** ([guide](05-OASIS-occlusion-aware-damage-assessment.md)): same "belief + plan for information gain" loop, but continuous damage (EKF instead of log-odds) and occlusion-aware.
- **→ [07] RAI-CoS** ([guide](07-RAI-CoS-reliability-AoI-collaborative-tracking.md)): same value-of-information messaging under a bandwidth budget, but sources can be biased and messages late or duplicated. VMBES's log-odds addition assumes independent, honest reports; RAI-CoS fixes that with provenance and covariance intersection.
- **Shares with [06] PrivEdge:** "send meaning, not pixels".

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem
- Detectors give object lists, not understanding. Occlusion, smoke and oblique views make scenes ambiguous.
- VLM-enabled UAV systems usually rely on the **cloud**, but disaster networks are down or overloaded.
- Multi-UAV systems either act alone or share **raw data**. There's **no shared semantic state** and no way for a human to inject hints.
- **Goal:** couple *what the drones understand* with *where they fly* and *when they talk*, under energy and bandwidth limits.

## 3. Formulation (the core math to know)
- The area is a grid of N cells. Each cell has an unknown binary vector s_i over classes K, and **K_crit** are the critical classes (collapsed structure, blocked road, human).
- M UAVs with dynamics x(t+1) = f(x,u) + w and battery E(t+1) = E(t) − ℓ(x,u,a) ≥ 0.
- **Belief map:** b_i^k(t) ≈ P(s_i^k = 1 | history).
- **Uncertainty:** H_crit(t) = Σ_i Σ_{k∈crit} H(b_i^k), the Shannon entropy of critical-class beliefs.
- **Bandwidth limit:** Σ_m β(y_m) ≤ B_max.
- **Objective:** minimize E[H_crit(T)] + α_E·energy + α_B·bandwidth, subject to dynamics, energy, bandwidth and a safe set.

## 4. Three modules

```
Image ─► [Perception] VLM(patch, mission prompt + local belief) → logits → calibrated σ(a·ξ+b) → p̂
       ─► Bayes update in log-odds: λ ← λ + log(p̂/(1−p̂))         (multi-UAV = just add log-odds)
       ─► [Semantic Fusion & Comm] score cells ζ = uncertainty γ × novelty ν → send top-K records (cell id, p̂ crit classes, metadata)
       ─► receivers fuse records as virtual observations (same log-odds add)
       ─► [Planning] receding horizon: max info gain − α_E energy − (α_B + λ_B) bandwidth; execute first action; repeat
       ─► λ_B ← [λ_B + ρ(Σ bandwidth − B_max)]+   (dual / shadow-price update)
Human hint ─► b ← (1−ξ)b + ξ b_H   (soft prior = virtual measurement)
```

1. **Perception:**
   - VLM: **VILA 2.0**, fine-tuned on disaster and infrastructure imagery.
   - Takes an image patch for each cell plus a text prompt (mission goals + nearby belief summary) and outputs class logits.
   - **Platt-style calibration** ψ_k(ξ) = σ(α_k ξ + β_k), learned offline.
   - Conditionally independent **Bernoulli observation model**, so the Bayes update has a closed form.
2. **Log-odds fusion:** λ = log(b/(1−b)). Each observation adds δ = log(p̂/(1−p̂)). That makes fusion **commutative and additive**: order doesn't matter and messages from several drones simply add. Convert back with a sigmoid.
3. **Semantic Fusion and Communication (SFC):**
   - **Uncertainty** γ_i = Σ w_k b(1−b). It peaks at b = 0.5.
   - **Novelty** ν_i = η/(η + d0), where η is the distance to the nearest recently reported cell. This avoids repeating what others already said.
   - Importance ζ = γ·ν. Send the **top-K cells**. Bandwidth = b_cell × |S|.
4. **Planning:**
   - Each UAV predicts an H-step trajectory.
   - **Expected information gain** = Σ predicted entropy drop on critical classes, minus energy and bandwidth cost.
   - Couples UAVs through a **Lagrange multiplier λ_B** (bandwidth shadow price) updated by **dual ascent**. When the network is congested, the price rises and drones talk less.
   - **MPC style:** execute only the first action, then re-plan.
5. **Human operator:** a region hint becomes a soft prior blend. It works like a virtual measurement with tunable confidence and pulls planning toward that region.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#04-vmbes)

| Term | Meaning |
|---|---|
| **Situational awareness** | Knowing what's where and how urgent it is |
| **Semantic belief map** | Grid of per-class probabilities |
| **Bernoulli observation model** | Each class in each cell is present or absent, observed with probability p̂ |
| **Log-odds** | log(p/(1−p)). Bayesian updates become additions |
| **Calibration (Platt scaling)** | σ(a·logit + b) so outputs behave like true probabilities |
| **Shannon entropy** | −p log p − (1−p) log(1−p). Highest at 0.5, meaning most uncertain |
| **Information gain** | Expected entropy reduction from a future observation |
| **Receding-horizon / MPC** | Optimize over H steps, execute one, re-plan |
| **Lagrange multiplier / shadow price** | The cost of one more unit of a constrained resource (here bandwidth) |
| **Dual ascent** | Raise the price when the constraint is violated, lower it otherwise ([·]+ keeps it ≥ 0) |
| **Value-of-information communication** | Send only what reduces others' uncertainty |
| **ArduPilot SITL** | Software-In-The-Loop flight simulator for ArduPilot autopilots |
| **Orthomosaic** | Stitched, geometrically corrected aerial map. Used for replay simulation |
| **T50 / T90 / early-hit** | Median and 90th-percentile time to find critical assets / fraction found in the first 20 s |
| **Lawnmower sweep** | Boustrophedon raster coverage |
| **PPO** | Proximal Policy Optimization (RL algorithm used by the DRL baseline) |

## 6. Experiments and results

**Setup:**
- Platform: Jetson Orin NX quadcopter (same as MAVREN) running VILA 2.0.
- **Setting 1:** replay-driven **ArduPilot SITL**. Simulated drone poses map to tiles of a real orthomosaic.
- **Setting 2:** outdoor field tests with a human actor, backpacks, jackets and bicycles, some partly occluded.
- **Baselines:**
  - **HSEI**: centralized, streams raw images to a ground station.
  - **Lawnmower**: raster coverage.
  - **DRL coverage planner** (PPO).
  - **Greedy-random waypoints**.

### Classification (cell-level argmax belief vs ground truth)
| Method | Sim Acc | Sim F1 | Outdoor Acc | Outdoor F1 |
|---|---|---|---|---|
| **VMBES** | **0.912** | **0.902** | **0.885** | **0.873** |
| HSEI | 0.861 | 0.839 | 0.832 | 0.812 |
| Deep RL | 0.843 | 0.822 | 0.812 | 0.793 |
| Lawnmower | 0.781 | 0.765 | 0.744 | 0.729 |
| Random | 0.733 | 0.710 | 0.694 | 0.676 |

About +5 accuracy points over the best baseline. The outdoor numbers are about 2–3 points lower than simulation everywhere because of real lighting and occlusion.

### Time to identify critical assets (seconds)
| Method | Sim T50 | Sim T90 | Early-hit (20 s) | Outdoor T50 | Outdoor T90 |
|---|---|---|---|---|---|
| **VMBES** | **40.2** | **49.5** | **0.71** | **52.4** | **63.9** |
| HSEI | 55.8 | 69.1 | 0.54 | 69.9 | 84.7 |
| Deep RL | 59.3 | 73.5 | 0.49 | 76.1 | 92.4 |
| Lawnmower | 88.0 | 102.7 | 0.31 | 113.2 | 132.5 |
| Random | 104.1 | 121.8 | 0.24 | 133.7 | 154.3 |

- **Median time drops about 28% vs HSEI and about 54% vs lawnmower.**
- **The tail is tighter too:** T90−T10 is 15.7 s vs 21.6 s, so results are more predictable. For rescue, the worst case matters.

### Energy and bandwidth
- **Energy:** lowest per-UAV Wh at every point of mission progress. Belief-driven paths avoid useless traversal.
- **Bandwidth:** lowest and most stable KB/s across trials. Only top-K semantic records are sent. HSEI streams raw images.

## 7. Limitations and tough spots
1. **The bandwidth and energy results are in figures only.** No exact % savings are stated in the text. If asked for a number, say "lowest in every trial in both settings."
2. **Independence assumption:** classes and observations are treated as conditionally independent. Correlated errors (the same VLM making the same mistake from two views) get **double-counted** in log-odds fusion. Fixes: covariance intersection or discounting repeated views.
3. **Calibration parameters are learned offline.** They may drift in new disaster types.
4. **Short conference paper:** no ablations (e.g., without novelty, without shadow price), no scaling study on the number of UAVs, and the number of runs isn't stated.
5. The replay simulator uses static orthomosaics, so there are no moving people or changing smoke.
6. Communication is assumed to reach all UAVs. Partitioned networks and delays are handled later in **RAI-CoS**, which is a good bridge to mention.

## 8. Likely interview questions

**Q1. Why log-odds?** Bayesian updating of a Bernoulli belief becomes addition in log-odds space. It's numerically stable near 0 and 1, commutative (order of messages doesn't matter) and cheap. Fusing a teammate's message is just adding its log-likelihood ratio.

**Q2. How do you decide what to transmit?** Score each cell by uncertainty × novelty. Uncertainty b(1−b) is highest when the belief is near 0.5, so another view would help most. Novelty down-weights cells near ones recently reported. Send the top-K. It's a value-of-information heuristic.

**Q3. How do multiple UAVs stay under one bandwidth budget without a central controller?** Lagrangian relaxation. The coupling constraint Σβ ≤ B_max becomes a price λ_B added to each UAV's communication cost. λ_B rises with dual ascent when total usage exceeds the budget and falls otherwise. Each UAV solves its own local problem given the price. It's the same idea as congestion pricing.

**Q4. Why receding horizon instead of a full plan?** Beliefs change after every observation, so a long plan goes stale. MPC re-plans each step with the latest belief and handles disturbances and new human hints.

**Q5. How does the human hint work mathematically?** As a convex blend b ← (1−ξ)b + ξ·b_H. It's equivalent to a virtual measurement with confidence ξ. It raises expected information gain in that region, so planners steer there, without changing the optimization structure.

**Q6. Why is VMBES faster than DRL coverage?** DRL maximizes *coverage*, so it visits everything evenly. VMBES maximizes *entropy reduction on critical classes*, so it goes where the important unknowns are and uses teammates' evidence to avoid duplicate visits.

**Q7. What happens if a VLM is overconfident?** Without calibration, overconfident p̂ values make log-odds jump and beliefs lock in early. That's why each class gets a learned calibration. You could also clip δ or temper it with a factor < 1.

**Q8. How does it relate to MAVREN?** MAVREN is the *on-board compute* layer (running the VLM efficiently on one drone). VMBES is the *team* layer (what to share and where to go). They're complementary.

## 9. Cheat sheet
- 3 modules: **Perception (VLM → calibrated p̂ → log-odds Bayes)**, **SFC (uncertainty × novelty → top-K)**, **Planning (MPC + bandwidth shadow price)**.
- Objective: final critical entropy + energy + bandwidth.
- Acc 0.912 sim / 0.885 outdoor. T50 40.2 s vs 55.8 s (HSEI). Early-hit 71% vs 54%.
- Jetson Orin NX, VILA 2.0, ArduPilot SITL + outdoor.
