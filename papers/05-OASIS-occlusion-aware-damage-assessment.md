# OASIS: Occlusion-Aware Semantic Inference and Sensing for UAV-Satellite Damage Assessment

> **Rashid, M. T., Siddique, M. J., & Shaqur, A.** *2026 22nd International Conference on Distributed Computing in Smart Systems and the Internet of Things (DCOSS-IoT)*, pp. 255–262. DOI 10.1109/DCOSS-IoT69657.2026.00039.
>
> **Your role:** 2nd author. It's the third paper in the "VLM on drones" line (MAVREN → VMBES → OASIS). The new ingredients are **satellite priors**, **occlusion geometry** and a **Kalman-filter belief with continuous damage severity**.

🎬 **Animation:** [`animations/oasis.html`](../animations/oasis.html)

---

## 1. Pitch it

**30 seconds:** After a disaster, satellite images arrive first. They cover everything but only show roofs from straight above. Drones see facades up close but can only visit a few places. OASIS combines the two. The satellite image gives each building a **prior damage estimate with uncertainty**. A VLM on the drone compares the satellite and drone views and outputs a **damage severity from 0 to 1**. An **extended Kalman filter** updates the belief over all buildings. A planner then flies to the viewpoint that **reduces total uncertainty the most**, which means it explicitly prefers angles where buildings **aren't occluded** by other buildings. It beat lawnmower, random and density-heuristic planners: **accuracy 0.875 vs 0.825** (wide-area) and 0.854 vs 0.798 (dense structures). It also corrected the satellite's habit of **underestimating severe damage**.

**Key idea in one line:** "Don't just collect images, go get the *missing* evidence. Model which buildings you can actually see from each spot, and fly where a look would teach you the most."

---

## Practical use case
**Rapid building-damage triage for FEMA or insurers after a hurricane or earthquake.** Satellite images arrive within hours and give a first guess for every building, but they only see roofs. OASIS sends one drone to the buildings where that guess is most uncertain and where a facade is actually visible (not blocked by a taller neighbor). After 20 minutes of flight, responders have a damage map with a confidence for every building, and the buildings that the satellite rated "minor" but are actually near collapse have been flagged. That decides where search teams and engineers go first.

## Main drawback to raise yourself
**The visibility model is only as good as the height map, and the EKF assumes one clear answer per building.** Ray casting uses a height field built from pre-event satellite data. After a disaster, rubble, collapsed buildings and trees change the geometry, so "visible" may be wrong. The EKF linearizes the VLM and models each building's damage as a single Gaussian, but a partly seen building can be genuinely ambiguous (either "minor" or "severe"); the authors list a particle filter as future work. Some macro-F1 values in the results table also look inconsistent with precision and recall.

## Related papers
- **Extends [04] VMBES** ([guide](04-VMBES-multi-UAV-semantic-belief.md)): VMBES asks which cells are uncertain; OASIS also asks which buildings can actually be seen from where. Binary log-odds become a Gaussian EKF; entropy drop becomes trace drop.
- **Same platform as [03] MAVREN** ([guide](03-MAVREN-VLM-on-UAV-scheduling.md)): Jetson Orin NX, VILA, SITL replay + field tests.
- **Related estimation tools in [07] RAI-CoS** ([guide](07-RAI-CoS-reliability-AoI-collaborative-tracking.md)): both use EKFs and information-driven decisions.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem
- **Satellite (nadir)** imagery covers wide areas but misses facades, lower floors and anything under a collapsed roof. It underestimates severity.
- **UAV (oblique)** imagery has the detail, but flight time is limited and **occlusion** from neighboring buildings, debris and trees blocks views.
- Prior work treats the modalities **separately**, uses **static pipelines** (classify a dataset) or **heuristic coverage** that ignores occlusion and the value of the next view.

## 3. Formulation
- A region holds N buildings (assets), each with **unknown continuous severity d★_i ∈ [0, 1]**.
- **Satellite prior:** d̂_i(0) = f_sat(S, F_i) and σ_i(0) = σ_sat(...). A satellite encoder trained on pre/post-event pairs gives mean and variance.
- **Visibility:** v_i(x) = 1 if there's **line of sight** from drone state x to building i. It's computed by **ray casting through a height field** built from the satellite data.
- **Uncertainty:** U(t) = Σ w_i σ_i(t), with weights for critical assets.
- **Goal:** choose a feasible trajectory (speed, climb rate, altitude band, view-angle limits, energy ≥ 0) that **minimizes terminal uncertainty U(T)**.

## 4. Method

```
Satellite tiles ─► f_sat, g_sat ─► prior μ0, Σ0 (diag)      + height field ─► ray casting
                                                                   │
UAV pose x_k ─► Visibility V(x) (prob. each asset visible) × View quality Q(x) (altitude, angle, texture) = W(x)
UAV image + satellite tile + structured prompts ─► VILA-2.7B ─► z_k (severity per asset) with noise R(x) (smaller when W high)
Linearize: H_k = ∂h/∂d (Jacobian, autodiff)  ;  H̃ = W(x)·H_k
EKF:  K = Σ H̃ᵀ (H̃ Σ H̃ᵀ + R)⁻¹ ;  Σ⁺ = Σ − K H̃ Σ ;  μ⁺ = μ + K (z − h)
Info gain of candidate pose x:  I(x) = tr Σ − tr Σ⁺(x)     (closed form, needs no actual image!)
Receding horizon:  min Σ[ −I(x) + λ_E·energy + λ_S·safety ] + Λ·tr Σ_{k+H}  → apply first control, repeat
```

1. **Gaussian belief over all buildings:** d★ ~ N(μ, Σ), where Σ is an **N×N covariance**. It can carry correlations between neighboring buildings.
2. **Occlusion-aware view operator W = V·Q** (diagonal). V is the visibility probability from ray casting and Q is the view quality. W scales the measurement matrix and shrinks the noise R for good views. **This is the key novelty:** occlusion and geometry enter the filter itself, so the planner can *reason about* them.
3. **VLM as a structured sensor (VILA-2.7B):** structured prompts, not free text. There are 5 prompt types:
   - satellite prior severity
   - visible UAV damage (facade collapse, roof failure, rubble)
   - cross-view comparison and update
   - occlusion check (fully or partially visible)
   - final severity + confidence (0–1)
4. **EKF update:** the VLM is linearized around the current mean (Jacobian via autodiff or finite differences). Why EKF? The state is a small bounded severity vector, and the updates are local corrections. A particle filter is future work for multimodal ambiguity.
5. **Information gain** I(x) = tr(Σ) − tr(Σ⁺(x)). This is the **A-optimal design** criterion (reduction in total variance). It **doesn't depend on the actual measurement**, only on geometry and the current belief, so the drone can score many candidate poses quickly. It has gradients for gradient-based planning.
6. **Receding-horizon planner:** H steps. Maximize information gain and penalize energy, obstacle proximity and the remaining trace at the horizon. Apply the first control and re-plan.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#05-oasis)

| Term | Meaning |
|---|---|
| **Nadir vs oblique imagery** | Straight down (satellite) vs angled (drone). Oblique shows facades |
| **Occlusion** | The target is blocked from view by other objects |
| **Line of sight (LOS) / ray casting** | Trace a ray from camera to target and check whether it hits a taller structure in the height field |
| **Height field / DSM** | Elevation of each ground point, including buildings |
| **Prior / posterior** | Belief before and after seeing data |
| **Extended Kalman Filter (EKF)** | A Kalman filter for nonlinear measurements, made by linearizing with the Jacobian |
| **Kalman gain K** | How much to trust a new measurement vs the prior |
| **Covariance Σ** | Uncertainty (variances) and correlations between estimates |
| **Jacobian H** | Sensitivity of the VLM output to the damage state |
| **Informative Path Planning (IPP)** | Choosing paths to maximize information gathered under a budget |
| **A-optimality / trace criterion** | Minimize the sum of variances (trace of Σ) |
| **Active perception** | The sensor decides where to look next |
| **Submodularity** | Diminishing returns. Classic IPP results give greedy (1 − 1/e) guarantees (Krause & Guestrin) |
| **Damage grades** | None → Destroyed (5 levels). Outdoor levels: cosmetic, roof damage, facade spall, structural compromise, near collapse |

## 6. Experiments and results

**Setup:**
- Simulation: replay-based ArduPilot SITL (pose maps to the real aerial patch).
- Field: outdoor tests with a Jetson Orin NX quadcopter around damaged structures and real occlusion patterns.
- **Baselines:** lawnmower coverage, greedy random waypoints, and a **density-aware heuristic** that goes to built-up areas but ignores occlusion.
- **Two scenarios:** **WideArea** and **Struct** (dense structures).

### Classification
| Method | WideArea Acc | Prec | Rec | F1 | Struct Acc | Prec | Rec | F1 |
|---|---|---|---|---|---|---|---|---|
| **OASIS** | **0.875** | 0.860 | 0.854 | 0.870 | **0.854** | 0.849 | 0.841 | 0.823 |
| Heuristic | 0.825 | 0.801 | 0.817 | 0.811 | 0.798 | 0.772 | 0.787 | 0.788 |
| Lawnmower | 0.777 | 0.770 | 0.756 | 0.761 | 0.744 | 0.742 | 0.724 | 0.731 |
| Random | 0.723 | 0.709 | 0.694 | 0.701 | 0.689 | 0.687 | 0.675 | 0.678 |

- About **+5 points accuracy** over the next best in both scenarios.
- Everything drops about 2 points in dense structures, where occlusion is worse.
- The ranking OASIS > heuristic > lawnmower > random holds for every metric.

### Figure results (qualitative)
- **Global uncertainty** falls fastest with flight distance for OASIS, and **occlusion resolution** (fraction of occluded assets eventually seen well) is highest.
- **Information efficiency** (information per distance flown) is highest overall and at all 5 controlled damage levels.
- **Confusion matrices:** **satellite-only systematically underestimates high severity.** With OASIS fusion the diagonal is stronger. This is the best concrete story for an interview.

## 7. Limitations and tough spots
1. **Exact uncertainty and efficiency numbers are only in figures.** The text gives no % improvements beyond Table II.
2. **F1 oddities in Table II:** OASIS WideArea F1 (0.870) is higher than both its precision and recall, and Struct F1 (0.823) is below both. That's possible with macro-averaging per class, but unusual. If pressed, explain that macro-F1 averages per-class F1 and isn't the harmonic mean of macro-P and macro-R.
3. **EKF assumes a Gaussian, unimodal belief** and a locally linear VLM. A VLM can jump between grades, which is multimodal. A particle filter is listed as future work.
4. **Satellite prior quality** depends on f_sat/g_sat trained on pre/post pairs. A stale or misregistered satellite image gives a wrong height field and wrong visibility.
5. **Baselines are simple** (no other information-theoretic planner). The authors acknowledge that "stronger uncertainty-aware baselines" are still needed.
6. Single UAV. A natural extension is multi-UAV, combining VMBES-style fusion with OASIS-style occlusion reasoning.

## 8. Likely interview questions

**Q1. Why combine satellite and UAV data?** They complement each other. Satellites give a cheap, complete **prior** and roof-level cues. UAVs give oblique detail but can't visit everything. The prior tells the drone where uncertainty is high, and the drone fixes the prior's biases, especially underestimation of severe damage.

**Q2. How do you model occlusion?** Cast rays from the candidate drone pose to each building footprint through the height field to get a visibility probability V. Multiply by a view-quality score Q (altitude, angle, texture). W = VQ scales the measurement matrix and lowers the noise for good views, so an occluded building yields almost no information and the planner avoids that pose.

**Q3. Why an EKF and not just averaging VLM scores?** Averaging ignores how confident each look is and how buildings relate. The EKF weights each measurement by its noise (Kalman gain), keeps a covariance per building and across buildings, and gives a principled uncertainty to plan on.

**Q4. Why is the information-gain formula so useful for planning?** For a linear-Gaussian model the posterior covariance doesn't depend on the measured value, only on H̃(x) and R(x). So you can compute tr Σ − tr Σ⁺(x) in closed form for thousands of candidate poses *before* flying there, with no VLM call needed.

**Q5. Why trace and not determinant (D-optimality) or entropy?** Trace equals the total variance. It's easy to interpret, cheap and differentiable. Log-det (entropy) penalizes correlation structure too and is costlier. Both are valid. Trace was the practical choice on the edge.

**Q6. How do you keep the VLM's output usable as a number?** Structured prompts that ask for severity 0–1 and confidence 0–1 per asset, then mapping to the observation vector z. The VLM is treated as a sensor, not a chatbot.

**Q7. Failure modes?** Wrong height field (new collapses change the geometry), VLM hallucinating damage, and overconfident confidence scores. Mitigations: update the height field from UAV depth, calibrate the confidence, and use a particle filter for multimodal cases.

**Q8. How does OASIS differ from VMBES?** VMBES: **multi-UAV**, **discrete classes**, Bernoulli/log-odds beliefs, bandwidth-aware sharing. OASIS: a **single UAV with a satellite prior**, **continuous severity**, a Gaussian EKF with full covariance, and **explicit occlusion geometry**.

## 9. Cheat sheet
- Satellite prior (μ0, Σ0) + UAV VLM (VILA-2.7B, structured prompts) → **EKF** over N buildings.
- **W = V·Q** (ray-cast visibility × view quality) shapes H̃ and R. That's the occlusion awareness.
- Planner: receding horizon maximizing **tr Σ − tr Σ⁺(x)** minus energy and safety costs.
- Acc **0.875 / 0.854** (WideArea / Struct) vs heuristic 0.825 / 0.798.
- The satellite alone underestimates severe damage. Fusion fixes it.
