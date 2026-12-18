# MAVREN: Running Vision-Language Models on Small UAVs for Search and Rescue

> **Rashid, M. T., Siddique, M. J., & Shaqur, A.** "MAVREN: A multilayered adaptive framework for deploying vision-language models on resource-constrained unmanned aerial vehicles for autonomous search and rescue." *Engineering Applications of Artificial Intelligence* 162 (2025), 112498. DOI 10.1016/j.engappai.2025.112498. Also an SSRN preprint (5104490). **About 17 citations.** Q1 Elsevier journal.
>
> **Your role:** 2nd author (lead: Md Tahmid Rashid, Illinois State). Be ready to say which parts you owned (e.g., visual encoder, experiments, baselines, analysis or writing).

🎬 **Animation:** [`animations/mavren.html`](../animations/mavren.html)

---

## 1. Pitch it

**30 seconds:** A drone that can *explain* what it sees is very useful in search and rescue. Instead of just "backpack," it can say "a charred firepit and trampled grass suggest someone camped here recently, so search the trails leading away." But vision-language models like LLaVA-13B are huge, and a drone carries a 40 W Jetson with a battery. MAVREN is an on-board framework that makes them fit. It does four things: compress the video into a context vector, quantize it with **block floating point**, do the arithmetic with **lookup-table bit-wise operations**, and schedule tasks on the processors with **branch-and-bound**, trading off energy, latency and accuracy. On a real quadcopter with a Jetson Orin NX it beat the best baseline scheduler by **up to 26% in throughput, about 23–24% in energy, up to 13.5% in latency and 7% in detection accuracy**.

**One-liner:** "MAVREN is a resource-aware runtime that lets full-size VLMs run on a drone's edge computer by combining adaptive quantization, cheap arithmetic and an energy-latency-accuracy-aware scheduler."

---

## Practical use case
**Search-and-rescue drone that explains what it sees, with no internet.** After a hiker goes missing in a forest with no cell coverage, a quadcopter with a Jetson Orin NX flies the area. Instead of only boxing "person" or "backpack", the on-board VLM answers questions like "Are there signs of recent human activity?" and reports "abandoned tent and fresh footprints near the creek". MAVREN's quantization, lookup-table arithmetic and energy-aware scheduler let the 7–13B model run inside the drone's 40 W power budget and keep the battery alive longer, so the drone can search a larger area in one flight.

## Main drawback to raise yourself
**The reported numbers are hard to reproduce and partly inconsistent.** The paper states block size and bit budget differently in different places (32/64 vs 64/2048), and some latency and FPS figures look too good for a 13B model on a Jetson. The scheduler uses a weighted sum with fixed weights (0.33/0.33/0.34), so the "best" trade-off depends on hand-chosen weights, and branch-and-bound is exponential in the worst case. Be ready to say what you'd fix: one consistent configuration table, open code, and a sensitivity analysis on the weights.

## Related papers
- **Foundation of Track B.** Every later drone paper assumes a VLM can run on board, which MAVREN made possible.
- **→ [04] VMBES** ([guide](04-VMBES-multi-UAV-semantic-belief.md)): many MAVREN-style drones sharing a belief map; same Jetson, VILA and HSEI baseline.
- **→ [06] PrivEdge-VLM** ([guide](06-PrivEdge-VLM-privacy-preserving-edge.md)): MAVREN's edge-vs-cloud resource trade-off, now with privacy leakage as a cost.
- **Budget idea carries on:** MAVREN's weighted energy/latency cost becomes VMBES's bandwidth price and RAI-CoS's Lyapunov queue.
- **Built on [02] MMTF-DES** ([guide](02-MMTF-DES-multimodal-desire.md)) conceptually: image-text fusion.

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem
- VLMs (LLaVA, VILA, BLIP, Qwen-VL) give **semantic reasoning**: captioning and VQA ("Is there a human?"). Plain detectors only give labels.
- **Constraints on a UAV:** limited compute (Jetson Orin NX: 100 TOPS, 16 GB, about 40 W ceiling), battery, strict latency, and often **no network**, so cloud offloading or MEC isn't an option.
- VLMs are **autoregressive**, with uneven workloads and batch sizes. Standard CPU schedulers (round robin, rate-monotonic) aren't built for this.
- **The gap:** prior work either shrinks the model, quantizes in isolation, or schedules assuming stable servers. Nobody optimized **energy + latency + accuracy together** for VLMs on SAR drones.

## 3. Formulation (know the shape, not every symbol)
- Tasks T_i are assigned to processors P_j with a binary variable x_ij. Each task is assigned exactly once, with capacity, deadline (t_i + C_i ≤ D_i) and latency (τ_i ≤ τ_max) constraints.
- **Cost:** J = α·E_total + β·L_total (energy vs latency weights).
- **Full scalarized objective:** max w1·Σ accuracy − w2·Σ energy + w3·Σ (tokens/s + FPS), with **w = 0.33 / 0.33 / 0.34**. Weighted-sum scalarization gives a Pareto point.
- Constraints: f_cpu ∈ [f_min, f_max], E ≤ E_max (10 Wh), τ ≤ 100 ms, power ≤ P_max, and utilization ≤ 1.
- It's a **task-to-processor assignment problem** (generalized assignment / bin-packing flavor), which is NP-hard in general. Hence branch-and-bound with pruning.

## 4. The four modules

```
Camera frames ─► [1 Visual Encoder] CNN → pool → LSTM → single-head attention → context vector c
             ─► [2 Block-FP Quantizer] split c into blocks, shared exponent per block, mantissa bits ∝ variance
             ─► [3 Bit-wise Executor] LUT multiply, XOR/AND add, reciprocal-LUT divide, piecewise-linear activations
             ─► [4 Branch-and-Bound Scheduler] assign tasks to CPU/GPU units minimizing J; feedback + prediction
             ─► TensorRT kernels on Jetson (via Protobuf descriptors, shared memory, POSIX signals, DVFS)
```

1. **Visual Encoder:** conv layers give a feature map, then pooling, then an **LSTM** for temporal context across frames, then **single-head self-attention** to weight key frames: α_t = softmax(q·k/√d). Output c = Σ α_t h_t. *Why LSTM and not liquid nets or temporal attention?* It's predictable, cheap and stable on the Jetson.
2. **Block Floating-Point (BFP) Quantizer:**
   - Partition c into B blocks of size d_B.
   - Shared exponent e_i = max⌊log2|c_ij|⌋.
   - Mantissa bits b_i are allocated by **block variance** (more variance, more bits) under Σb_i ≤ B_total.
   - Quantize: ĉ_ij = round(c_ij / 2^e_i).
   - Error ε_i = Σ(c_ij − 2^e_i ĉ_ij)². Runs in linear time O(d).
3. **Bit-wise Computation Executer:**
   - Products of mantissas come from a **lookup table**, then get shifted by the exponents.
   - Addition handles carries with XOR/AND.
   - Division = multiply by a reciprocal from a LUT.
   - ReLU/sigmoid/GELU use **piecewise-linear LUTs** with error ≤ 0.7%.
   - **Energy Reduction Factor (ERF)** = E_float / E_bit, **up to 5×**. Accuracy loss vs FP32 is < 0.7%. Cost O(B·d_B²).
4. **Branch-and-Bound Optimizer:**
   - Best-first search over task→processor assignments using a priority queue keyed on an energy lower bound.
   - Prunes infeasible branches (capacity or deadline) and branches whose **relaxed lower bound ≥ best so far**.
   - Worst case exponential, about O(N log N) in practice.
   - Adapts at runtime: S_ij(t+Δt) = S_ij(t) + ΔS_ij, with a stochastic prediction of future energy Ê_future.
   - Raise α when the battery is low. Raise β for urgent missions.

**Deployment details:**
- Models: LLaVA-1.6 **13B** and VILA **7B** with **W4A16** (4-bit weights, 16-bit activations), 40% pruning, LoRA adaptation.
- Stack: NanoLLM (TVM/MLC kernels), TensorRT, JetPack 6.2, Docker, NVMe.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#03-mavren)

| Term | Meaning |
|---|---|
| **VLM** | Vision-Language Model: image encoder + LLM. Does captioning and VQA |
| **LLaVA / VILA** | Open VLMs (LLaVA-1.6 13B, VILA 7B from NVIDIA, edge-friendly) |
| **SAR** | Search and Rescue |
| **SBC / Jetson Orin NX** | Single-board computer. NVIDIA edge GPU module: 100 TOPS, 16 GB, 6-core ARM CPU |
| **Block Floating Point** | A group of numbers shares one exponent, and each keeps its own mantissa. Between INT and FP in cost and accuracy |
| **Mantissa / exponent** | value = mantissa × 2^exponent |
| **W4A16 / INT8 / FP16** | Weight/activation precisions. Lower bits mean less memory and energy |
| **LUT** | Lookup table: precomputed results replace arithmetic |
| **Piecewise-linear approximation** | Approximates a nonlinear function with linear segments |
| **Branch and bound** | Exact search that prunes subtrees whose optimistic bound can't beat the best known solution |
| **Weighted-sum scalarization** | Turns multi-objective optimization into a single objective with weights |
| **DVFS** | Dynamic Voltage and Frequency Scaling: lowers the clock to save power |
| **TensorRT** | NVIDIA inference optimizer/runtime |
| **HSEI / RMS / RR** | Baselines: Hierarchical Scheduling for Edge Intelligence, Rate-Monotonic Scheduling (static priority by rate), (enhanced) Round Robin |
| **Throughput** | Tokens/s and frames/s |
| **Thermal throttling** | The chip slows itself down when hot. Seen in baselines near 40 W |

## 6. Experiments and results

**Testbed:**
- Hardware: custom quadcopter, Jetson Orin NX 16 GB, 12 MP camera, 4S LiPo.
- Power measurement: **INA219 current sensor + ESP32 logging at 1 Hz** on the Jetson power rail, with P = (U_sense/R_sense)·U_load.
- Each configuration was run 3 times and averaged.

**Scenarios:**

| # | Setting | Entities |
|---|---|---|
| 1 | Indoor warehouse | Waving or motionless actors, backpack, jacket |
| 2 | Outdoor with occlusion | Adds bicycle, smoking campsite and car, some under canopy. The drone revisits low-confidence spots |
| 3 | Multi-UAV | 6 UAVs |
| 4 | Post-disaster stress test | 10 UAVs, 10→50 "missing persons" |

### Headline numbers vs the best baseline
| Metric | Result | Best baseline |
|---|---|---|
| Detection accuracy | **+7%** average | HSEI |
| Energy | **about 23–24% lower** | Round Robin |
| Latency | **−12.89% / −8.90% / −13.51%** (indoor / outdoor / multi-UAV, FP16) | HSEI |
| Throughput INT8 | **+23.52% (LLaVA), +26.11% (VILA)**. 22.23 / 24.63 FPS vs 18.00 / 19.53 | HSEI |
| Throughput FP16 | +23.86% / +22.51%. 18.17 / 20.50 FPS | HSEI |

### Latency table (ms, indoor, 1→5 persons)
MAVREN 10.2→14.1 · HSEI 12.0→15.9 · RMS 14.5→18.4 · RR 16.8→20.7. MAVREN is lowest in every cell, and the ordering is the same in all scenarios.

### Stress test (10→50 persons)
- Accuracy: MAVREN **about 90% → 86%**. HSEI and RMS drop 6–10 points. RR falls **below 72%**.
- Power: MAVREN stays at **31–34 W**. RR and RMS approach the **40 W ceiling and thermally throttle**.
- Latency: MAVREN stays at about **14–16 ms**. Baselines climb, worst beyond 30 persons.

### α/β sensitivity (accuracy is bell-shaped)
- 21% deadline-critical tasks: best accuracy at about α 0.5–0.6 (79.5–82.3%).
- 45% deadline-critical tasks: best at **α 0.3 / β 0.7 (81.6%)**. When urgency rises, the optimum shifts toward latency.
- Pushing α up lowers power (about 23 W) but raises latency. Pushing β up does the opposite (about 30 W, 12 ms).

### Parameter sweep (LLaVA, indoor)
| Block size d_B | 16 | 32 | **64** | 128 | 256 |
|---|---|---|---|---|---|
| Accuracy % | 72.9 | 78.1 | 74.1 | 63.7 | 55.3 |
| Power W | 35 | 28 | **19** | 18 | 15 |

| Bit budget | 128 | 512 | 1024 | **2048** | 4096 |
|---|---|---|---|---|---|
| Accuracy % | 42.9 | 68.1 | 71.1 | 74.1 | 77.8 |
| Power W | 16 | 17 | 17 | **19** | 24 |

**Read:** smaller blocks mean less quantization error, up to a point. Below 32 the overhead of managing blocks dominates. The authors chose **64 blocks with a 2,048-bit budget** as the power/accuracy sweet spot. Block 32 has higher accuracy but costs 9 W more. Above 4,096 bits the system became unstable.

## 7. Limitations and tough spots (prepare these)
1. **Parameter inconsistency:** Section 4.2 says "block size 32, bit budget 64," but the sweep says **64 and 2,048**. If asked, the sweep (Section 5.4.7) is the final deployed choice, and 32 gives the top accuracy but at +9 W.
2. **Energy is 23% in the abstract and about 24% in the body.** Same result, rounded differently.
3. **About 10–15 ms "latency per inference" and 20+ FPS for a 13B VLM** look very fast. Generating a full caption takes far longer on an Orin NX. Be ready to explain *what was timed*: per scheduled inference task or block through the optimized pipeline, not end-to-end caption generation. Check with Tahmid how it was measured before a deep technical interview.
4. **Accuracy metric for VLM output** ("detection accuracy" against ground-truth entities) is loosely defined. Captions were judged for whether they mention the target entities.
5. **Baselines are schedulers** (HSEI, RMS, RR), not other VLM-compression methods (AWQ, GPTQ, speculative decoding). A reviewer could ask for those comparisons.
6. **Staged scenarios** with actors, not real disasters. That's acknowledged in the paper.
7. Only 3 runs per configuration, and no confidence intervals are reported.
8. A typo in Table 13 ("7.78" should be about 79.8).

## 8. Likely interview questions

**Q1. Why put the VLM on the drone and not in the cloud?** Disaster zones lose connectivity. Uplink bandwidth for video is scarce, and round trips add seconds. On-board inference keeps working offline and only sends text and alerts.

**Q2. What is block floating point and why use it here?** Each block of values shares one exponent, and each value keeps a short mantissa. You get most of FP's dynamic range at close to integer cost. We also give **high-variance blocks more mantissa bits**, so precision goes where the information is.

**Q3. How do LUT-based operations save energy?** Floating-point multiplies are expensive in energy. With short mantissas, every possible product fits in a small table, so a multiply becomes a lookup and a shift. Nonlinearities become a table lookup with linear interpolation. We measured up to a 5× energy reduction factor with < 0.7% accuracy loss.

**Q4. Why branch-and-bound and not a greedy heuristic or ILP solver?** B&B returns the optimal assignment for the small per-cycle task sets on a drone (≤ 100 tasks, a few processors), and pruning keeps it fast. Greedy can be far from optimal under tight deadlines. A full ILP solver is heavier to ship on the device. Worst case is exponential, so we bound the problem size per scheduling cycle.

**Q5. How does the system adapt when the battery gets low?** Raise α in J = αE + βL, so the scheduler prefers low-power assignments and DVFS settings. For urgent tasks, raise β. The sensitivity study shows the accuracy optimum shifts with the share of deadline-critical tasks.

**Q6. Why an LSTM in 2025?** It has a predictable memory and compute profile on the Jetson, and it beats temporal attention in some forecasting studies. The single-head attention on top picks key frames. Multi-head is future work.

**Q7. How did you measure energy?** We put an INA219 shunt sensor on the Jetson's power rail, logged with an ESP32 at 1 Hz to an SD card, averaged per task, and ran each 3 times.

**Q8. What happens under heavy load?** At 50 targets, baselines hit about 40 W and thermally throttle, so accuracy drops (RR < 72%). MAVREN holds 31–34 W and about 86% accuracy, because the scheduler predicts future energy and spreads the work.

**Q9. What would you improve?** Compare against modern LLM compression (AWQ, GPTQ, speculative decoding). Report end-to-end caption latency. Test in real disasters. Learn the α/β policy with RL. Extend to multi-UAV cooperative offloading.

**Q10. Explain W4A16.** Weights are stored in 4 bits (memory dominates for 13B parameters, so about 7 GB instead of 26 GB). Activations stay 16-bit to preserve accuracy, and they're dequantized on the fly in the matmul kernels.

## 9. Cheat sheet
- 4 modules: **Encoder (CNN + LSTM + attention) → BFP quantizer → LUT bit-wise executor → B&B scheduler**.
- Jetson Orin NX on a real quadcopter. LLaVA-1.6 13B and VILA 7B with W4A16.
- vs best baseline: **+26.11% throughput (VILA INT8), −23% energy, −13.51% latency (multi-UAV), +7% accuracy**.
- Stress test: 90→86% accuracy, 31–34 W. Baselines hit 40 W.
- J = αE + βL. Weights 0.33/0.33/0.34. ERF up to 5×. < 0.7% loss.
