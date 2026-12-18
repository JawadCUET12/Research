# RAI-CoS: Reliability-Calibrated, Age-of-Information-Aware Collaborative Sensing for Multi-UAV Tracking

> **Rashid, M. T., Ahmed, M. S., & Siddique, M. J.** "RAI-CoS: Reliability-Calibrated Age-of-Information-Aware Collaborative Sensing for Resilient Multi-UAV Tracking over Intermittent Networks." *Computers* (MDPI) 15(10), 711, 2026. DOI 10.3390/computers15100711. Published 13 Oct 2026. About 2 citations.
>
> **Your role:** 3rd author. It's the heaviest paper mathematically: estimation theory, networking and multi-agent RL all at once. Focus on the **four ideas** in Section 1 and you can handle most questions.

🎬 **Animation:** [`animations/raicos.html`](../animations/raicos.html)

---

## 1. Pitch it

**30 seconds:** Eight drones track ten vehicles on a city road network. They also get reports from fixed roadside monitors and from phones, and the radio links drop, delay and reorder packets. RAI-CoS answers four questions:
- **(1) Whom do I trust?** A Beta posterior per source *and context* (range, visibility, motion), learned from later independent confirmations.
- **(2) What time is this report really about?** Insert late reports at their **generation time** and replay history (out-of-sequence processing), not at arrival time.
- **(3) Have I already counted this?** Provenance tracking plus **covariance intersection** for unknown correlation.
- **(4) What's worth sending, and to whom?** Predicted uncertainty reduction *at the receiver* per byte, scheduled with a **Lyapunov virtual queue** to respect a bandwidth budget.

A recurrent MAPPO policy then flies the drones on these beliefs. Under the nominal 20% loss and 2 s delay it reached **85.7% tracking continuity vs 81.0% for the best published baseline (VIL2C)** while sending **26% fewer bytes**. Under severe stress it held **70.9% vs 60.1%**.

**Key message:** "Freshness (AoI) alone isn't value. A fresh biased report can hurt, and an old precise one can help if you put it at the right time."

---

## Practical use case
**Police or border-patrol drones tracking vehicles across a city with spotty radio links.** Eight drones follow a convoy of vehicles. They also get reports from traffic cameras and citizen phone apps, and the radio links drop or delay packets. RAI-CoS learns that a particular traffic camera has drifted and downweights it, inserts a phone report that arrives 2 s late at the time it was actually taken, avoids counting the same sighting twice when it is relayed through another drone, and sends only the updates that a teammate actually lacks. The team keeps the vehicles in track 86% of the time while staying inside the radio budget.

## Main drawback to raise yourself
**Everything is validated in simulation, and the system is complex to tune.** Mobility comes from SUMO and network effects from replayed ns-3 traces; mobile crowd sources are simulated. There are many hand-set parameters (forgetting factor 0.995, gate thresholds 0.15/0.65, Lyapunov V = 8, 5th percentile, minimum ΔI), and the reliability model needs later independent confirmations to learn, so a target seen by only one source can't be checked. The MAPPO policy needs 10M training steps per seed, which makes retraining for a new city costly.

## Related papers
- **Extends [04] VMBES** ([guide](04-VMBES-multi-UAV-semantic-belief.md)): value-of-information messaging under a bandwidth budget, but drops VMBES's assumptions that reports are honest, independent and on time.
- **Shares estimation tools with [05] OASIS** ([guide](05-OASIS-occlusion-aware-damage-assessment.md)): EKF-based belief and information gain.
- **→ [08] AgentGuard** ([guide](08-AgentGuard-zero-trust-LLM-agents.md)): provenance/ancestry tracking and conservative Bayesian trust (Beta 5th percentile) reappear as AgentGuard's provenance label and taint floor.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem
- Multi-UAV tracking with **heterogeneous sources**:
  - **UAVs**: σ = 3.5 m.
  - **Fixed monitors**: can develop persistent bias or fail.
  - **Simulated mobile crowd sources**: heavy-tailed Student-t errors.
- **Intermittent networks:** loss, delay, jitter, bursts, reordering, duplicates, clock offsets.
- **Coupled issues:** reliability affects covariance, covariance affects communication value, and delivered reports affect the beliefs that drive motion. They have to be solved *together*.
- **Gaps in prior work:**
  - Learned communication (SchedNet, CACOM, VIL2C, CoDe) treats messages abstractly.
  - AoI methods use freshness as value.
  - Truth-discovery methods lack physical-time state.
  - Distributed trackers don't schedule bytes.

## 3. System and formulation (key pieces)
- **Target dynamics:** 4-mode **IMM-EKF** (constant velocity, slow/stop, accelerate, coordinated turn). Position-only 2D measurements.
- **Report** = typed record: id, source, context, target, observation, covariance, **generation timestamp**, confidence, **provenance (ancestry)** and deadline class.
- **Packet sizes:** a 112-byte point payload or a 160-byte track digest, plus a 32-byte envelope. **Every byte is counted**: retries, ACKs, clock sync and failed transmissions.
- **Age of Information** Δ = t − (generation time + processing + queue + link delay). It's descriptive, *not* sufficient on its own.
- **Clock sync:** a per-neighbor affine offset and drift filter from two-way timestamps. Timing uncertainty is added to the measurement covariance through a Jacobian.
- **Objective:** maximize tracking utility + captures − uncertainty (log det P) − bytes − energy − safety penalties, subject to:
  - **long-run average bytes ≤ 5.17 KB/s per UAV** (50% of uncapped AllShare)
  - battery ≥ 20%
  - delivery before expiry (30 s, or 5 s for urgent alerts)
  - **live lag L = 15 s**

## 4. Method: Trust → Transmit → Fuse → Act

```
TRUST     r ~ Beta(α,β) per (receiver, source, context); forgetting ρ=0.995 (→0.98 on drift);
          hierarchical shrinkage context→source→type (λ=20); use the 5th PERCENTILE (conservative) for control
          + innovation check: Mahalanobis 99.5% gate, then inlier prob η = r·N(ν;0,S) / (r·N + (1−r)·c_out)
            η ≤ 0.15 reject | 0.15–0.65 downweight (R_eff = R/η) | ≥ 0.65 accept
FUSE      15 s ring buffer per target; insert independent point at GENERATION time (Joseph-form EKF update),
          then REPLAY later events; exact duplicate ancestry → drop; unknown correlation → Covariance Intersection
          P_CI⁻¹ = ωP1⁻¹ + (1−ω)P2⁻¹, ω minimizes log det P_CI
TRANSMIT  value of report m to receiver q:  g = p_deliver · urgency · ΔI(entropy reduction at arrival) − λ_dup·dup − λ_E·energy
          Lyapunov drift-plus-penalty: pick x maximizing Σ x·(V·g − Q·bytes),  V=8;  Q ← max(0, Q + bytes − budget)
          (greedy by value-per-byte; require p_del ≥ 0.2 and ΔI ≥ 0.0075 nats)
ACT       target tokens → set-attention (2 blocks × 4 heads) + UAV and link/queue encoders → GRU(256) → move + target-priority heads
          trained with MAPPO (centralized critic, decentralized actor), PopArt
```

1. **Context-conditioned Beta reliability:**
   - A report is "correct" (y = 1) if a **later, independent** confirmation lands within the χ² 95% ellipse. Independent means a disjoint-provenance UAV, a monitor or a later low-covariance local estimate. **Retransmissions can't confirm themselves.**
   - Contexts: source type × range band × visibility × motion regime. Sparse contexts **back off** to source-level and type-level priors.
   - **The 5th percentile** of the posterior (not the mean) is used for admission, so new or unknown sources stay cautious.
2. **Report consistency:** the current innovation is checked separately from source history. It's a **Gaussian-vs-uniform-outlier mixture** inside the gate. Downweighting inflates the covariance.
3. **Physical-time OOSM:** a 2-s-old observation describes where the car *was*. Update the state at that time and propagate forward, instead of pretending it's current.
4. **Provenance + CI:** track digests may already contain information the receiver has. If the overlap is exact, drop it. If correlation is unknown, use **CI**, which is consistent (never overconfident) for any cross-correlation.
5. **Receiver-specific value per byte:**
   - The sender predicts the receiver's covariance from that receiver's last digest.
   - ΔI = ½[ln det P⁻ − ln det P⁺] (Gaussian entropy drop at the predicted arrival time).
   - Urgency is boosted for aging, nearly lost or capturable tracks.
   - Penalized for duplicate ancestry and transmit energy.
6. **Virtual queue (Lyapunov optimization):**
   - Q grows when bytes exceed the budget, which raises the "price" of bytes.
   - The proven trade-off: O(1/V) utility gap vs O(V) backlog.
   - The deployed greedy version gets close to the exact solver.
7. **Recurrent decentralized control:** a GRU keeps context when packets stop arriving. Set attention handles a variable number of targets.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#07-rai-cos)

| Term | Meaning |
|---|---|
| **Age of Information (AoI)** | Time since the freshest received update was *generated* |
| **OOSM** | Out-of-sequence measurement: a measurement arriving after newer ones have been processed |
| **IMM-EKF** | Interacting Multiple Model filter that mixes several motion models (each an EKF) by probability |
| **Joseph form** | Numerically stable covariance update: (I−KH)P(I−KH)ᵀ + KRKᵀ |
| **Mahalanobis distance / χ² gate** | νᵀS⁻¹ν. Reject if it's beyond the 99.5% χ² quantile |
| **Covariance Intersection (CI)** | Fusion rule that stays consistent when the cross-covariance is unknown |
| **Provenance / ancestry** | Which original observations a report contains. Prevents double counting |
| **Beta-Bernoulli posterior** | Conjugate model for a success probability: α = successes + prior, β = failures + prior |
| **Forgetting factor** | Decays old evidence so reliability can track drift |
| **Hierarchical shrinkage** | Sparse contexts borrow strength from coarser levels |
| **Brier / ECE / AUROC** | Calibration (squared error / binned gap) and ranking quality of probabilities |
| **NEES** | Normalized estimation error squared. Should equal the state dimension (2 here) if the covariance is honest |
| **GOSPA / OSPA** | Multi-target error metrics combining localization and missed/false tracks |
| **Lyapunov drift-plus-penalty** | Neely's method: a virtual queue enforces a long-term average constraint |
| **MAPPO / CTDE** | Multi-agent PPO with centralized training (critic sees everything) and decentralized execution |
| **PopArt** | Adaptive normalization of value targets |
| **SUMO / ns-3** | Traffic mobility simulator / network packet simulator |
| **Hierarchical paired bootstrap** | Resample seeds, then episodes within seeds, for confidence intervals |

## 6. Experiments and results

**Setup:**
- Simulation: SUMO road mobility (OpenStreetMap) + replayed ns-3 packet traces.
- **Train and test on Beijing routes. Transfer test on Chicago-grid and Normal, IL**, which were never used for training or selection.
- Scale: 8 UAVs, 10 targets, 12 monitors, 30 mobile sources, 600 s episodes.
- Training: 5 seeds × 10M steps.
- Testing: 100 paired episodes per seed.
- Hardware: **Jetson Orin NX trace replay**.

**Baselines:**
- Local only, FIFO, AllShare
- AoI-DS-MAPPO, SchedNet, CACOM, **VIL2C**, **CoDe**
- Estimation benchmark: CI-GM-PHD (Clark & Campbell) and TC-OSPA2
- PerfectShare oracle

### Nominal point (20% loss, 2 s delay, 50% bandwidth)
| Method | Continuity % | RMSE m | Reacq s | Tx MB | Wh/target | Budget violation % |
|---|---|---|---|---|---|---|
| Local only | 66.8 | 18.9 | 16.8 | 0 | 29.8 | 0 |
| RewardStability-FIFO | 75.8 | 14.8 | 12.7 | 24.8 | 26.7 | 7.8 |
| AllShare (uncapped) | 77.2 | 14.0 | 12.0 | 49.6 | 27.9 | 62.4 |
| CACOM | 79.8 | 12.4 | 10.2 | 20.8 | 25.0 | 2.0 |
| CoDe | 80.4 | 12.0 | 9.8 | 21.1 | 24.8 | 2.4 |
| VIL2C (best published) | 81.0 | 11.8 | 9.6 | 18.5 | 24.3 | 1.2 |
| **RAI-CoS** | **85.7** | **9.1** | **7.1** | **13.7** | **21.4** | **0.4** |
| PerfectShare (oracle) | 89.8 | 7.5 | 5.7 | 51.2 | 21.8 | – |

**vs VIL2C:** +4.7 pts continuity, +5.6% captures, **−25.9% bytes, −22.9% RMSE, −11.9% energy**. AllShare sends 3.6× more bytes and still does worse, because congestion and stale data hurt. **More communication isn't better.**

### Stress
- **Loss × delay grid** (0–50% loss, 0–10 s delay): RAI-CoS leads the best of AoI-DS, VIL2C and CoDe by **8.1 points on average**. At 50% loss and 10 s delay: **62.8% vs CoDe 41.8% vs FIFO 28.2%**.
- **Compound severe** (40% loss, 5 s delay, 25% monitor failure, 50% participation, 15 s blackout): **70.9% vs CoDe 60.1% vs FIFO 47.6%**.
- **Tail:** 10th-percentile continuity 73.8% vs VIL2C 66.4%.

### Reliability calibration
| Estimator | Brier ↓ | ECE ↓ | AUROC ↑ | Harmful accept % ↓ | Drift recovery s ↓ |
|---|---|---|---|---|---|
| Fixed priors | 0.151 | 0.116 | 0.718 | 27.8 | – |
| PRBTD-style | 0.089 | 0.064 | 0.842 | 16.7 | 74 |
| Beta, no context | 0.075 | 0.052 | 0.869 | 13.8 | 43 |
| **Context Beta** | **0.061** | **0.038** | **0.903** | **9.6** | **32** |

### Fusion
| Variant | RMSE | NEES (target 2) | Continuity |
|---|---|---|---|
| Arrival-time fusion | 18.7 | 3.81 | 73.6 |
| AoI exponential discount | 13.5 | 3.12 | 80.2 |
| OOSM, no reliability | 12.1 | 2.48 | 81.8 |
| OOSM + reliability, no provenance/CI | 10.0 | **2.89 (overconfident)** | 84.4 |
| **Full** | **9.1** | **2.12** | **85.7** |

**Insight:** without provenance and CI, RMSE improves but **NEES rises**. The filter becomes *overconfident* because it double-counts evidence. CI restores honest covariance.

### Distributed-tracking benchmark (estimation only)
GOSPA: **11.8 m** vs TC-OSPA2 14.7 vs CI-GM-PHD 15.3. Traffic: **13.6 MB** vs 17.6 / 20.1.

### Communication
- Continuity at 10% bandwidth: 73.8%. At 50%: 85.7%. At 100%: 87.5%. **Most of the value comes by half bandwidth.**
- **98.6% of delivered reports had positive realized information gain.** 0.49 nats per delivered KB.
- Budget violation 0.4% (fixed threshold: 6.8%). P95 AoI 4.8 s. 7.4% expired. 3.1% duplicates.

### Ablations (continuity, from 85.7)
| Removed | Continuity |
|---|---|
| Arrival-time fusion | **77.4** (largest drop) |
| Feed-forward actor | 79.3 |
| AoI decay | 80.2 |
| Reliability | 80.8 |
| Delivery probability | 81.9 |
| Fixed-threshold scheduler | 82.0 |
| Consistency check | 82.1 |
| No forgetting | 82.5 |
| Provenance | 82.8 |
| Receiver-specific gain | 83.1 |
| CI | 83.4 |
| Posterior mean (no lower bound) | 83.7 |

### Jetson Orin NX decision stack
- **11.0 ms mean, 16.1 ms P95, 812 MB, 18.7 W.**
- The biggest parts are the GRU actor (4.8 ms, TensorRT FP16) and OOSM replay (2.8 ms).
- Stress case (12 targets, 64 candidates): 18.9 ms P95.

## 7. Limitations
1. **Simulation-heavy.** Real flights weren't done. The Jetson is *trace replay* of the decision stack, not flight.
2. Mobile crowd sources are **simulated**.
3. Assumes non-adversarial sources. Authentication and spoofing are left to a security layer (a good link to **AgentGuard**).
4. Positions only (no bearings or images). The common association front end is fixed.
5. Many hand-set thresholds (η 0.15/0.65, V = 8, λ = 20, L = 15 s). Sensitivities are in the supplement.
6. The queue-stability proof covers the exact rule under i.i.d. assumptions. The deployed greedy version is checked empirically.

## 8. Likely interview questions

**Q1. Why isn't AoI enough?** AoI measures freshness, not accuracy or relevance. A fresh report from a biased monitor can corrupt the track. A 3-second-old precise UAV observation is valuable if applied at the time it was taken. The ablation shows AoI decay at 80.2% vs 85.7% for generation-time fusion.

**Q2. Explain out-of-sequence processing.** Keep a 15 s history of filter states. When a late measurement arrives, find the state at its generation time, apply the Kalman update there, then re-run all later updates in order. Arrival-time fusion would apply an old position to the current state, which is a bias.

**Q3. What is covariance intersection and why use it?** When two estimates share unknown common information (e.g., both include the same earlier report), a standard Kalman fusion double-counts it and becomes overconfident. CI fuses P⁻¹ = ωP1⁻¹ + (1−ω)P2⁻¹, which is guaranteed consistent for any correlation. ω is chosen to minimize det P. Our NEES result shows exactly this: without CI, NEES was 2.89, and with CI it was 2.12, close to the ideal 2.

**Q4. Why the 5th percentile of the Beta and not the mean?** Conservatism under uncertainty. A new source with 2 successes out of 2 has a high mean but a wide posterior. The lower quantile keeps its influence small until evidence accumulates. The ablation shows the mean lowers continuity to 83.7%.

**Q5. How do you get "correctness" labels online without ground truth?** Delayed independent confirmation. Propagate the report to a later time and compare it with an observation from a source with disjoint provenance. If it's inside the 95% χ² ellipse, y = 1. Retransmissions or descendants can't confirm their own ancestor.

**Q6. Explain the virtual queue.** Q(t+1) = max(0, Q + bytes − budget) accumulates overspending. Each epoch, pick messages maximizing V·value − Q·bytes. When we've overspent, bytes become "expensive". Lyapunov theory guarantees the long-term average budget holds, with an O(1/V) optimality gap.

**Q7. Why receiver-specific value?** The same report is worthless to a drone that already has a tight track and critical to one whose track is about to be lost. We predict each receiver's covariance from its last digest and compute the entropy reduction for *that* receiver.

**Q8. Why a GRU policy?** Under intermittent links, observations are partial and bursty. Recurrent memory lets the policy keep acting sensibly during blackouts. A feed-forward actor drops to 79.3%.

**Q9. How did you make the comparison fair?** Same SUMO/ns-3 traces, seeds, association front end, action space, training budget (10M steps × 5 seeds) and byte accounting for all methods. Hierarchical paired bootstrap intervals. Transfer maps were never used for selection.

## 9. Cheat sheet
- 4 phases: **Trust (context Beta, 5th percentile + innovation mixture) → Fuse (generation-time OOSM + provenance + CI) → Transmit (receiver ΔI per byte + virtual queue, V = 8) → Act (set-attention GRU MAPPO)**.
- **85.7% vs VIL2C 81.0%** continuity. **−26% bytes**. RMSE 9.1 vs 11.8 m. Severe **70.9 vs 60.1**.
- ECE 0.038, AUROC 0.903, drift recovery 32 s. NEES 2.12.
- Budget 5.17 KB/s per UAV. Violation 0.4%. Decision stack 11 ms on Orin NX.
