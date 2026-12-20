# AgentGuard: Towards a Zero-Trust Communication Plane for Networked LLM Agent Systems

> **Rashid, M. T., & Siddique, M. J.** "Towards a Zero-Trust Communication Plane for Networked LLM Agent Systems." arXiv:2612.17184 [cs.NI], 10 Dec 2026. Accepted at **IEEE INFOCOM 2027** (per your website). Code: github.com/tahmidaxe/AgentGuard-LLM. Demo: agllm.vercel.app.
>
> **Your role:** 2nd of only **two** authors (SIU affiliation). This is your newest and most "hot topic" paper (LLM agent security), so expect the most questions on it. With two authors, interviewers will assume you own a large part. Prepare a clear statement of what *you* built (for example the testbed, the mediator, the evaluation or the theory).

🎬 **Animation:** [`animations/agentguard.html`](../animations/agentguard.html)

---

## 1. Pitch it

**30 seconds:** Multi-agent LLM systems now help run networks and clouds, but the channels between agents, tools and memories carry no security information. One poisoned document or compromised tool can take over one agent and then spread from agent to agent like a worm. Defenses that guard a single model can't see that spread. **AgentGuard moves security into the network:** every message gets signed labels (where it came from, how sensitive it is, what it may do, how suspicious it is), a mediator sits on every channel, and expensive inspection is placed only where it cuts the most attack reach. On a Kubernetes/Istio prototype it cut **targeted attack success from 55.5% to 6.8%** and **contagion reach from 82% to 12%**, for **9 ms added P99 latency** and 12% overhead.

**2 minutes:** add the three technical ideas.
1. **Labels that travel (information-flow control):** provenance (union), sensitivity (lattice join), capability (intersection with the node's grant = least privilege), and two taint scores combined by noisy-OR, one Bayesian and one monotone "floor".
2. **Where to inspect (optimization):** choosing which channels get a detector is NP-hard, but the damage-reduction objective is **monotone submodular**, so lazy greedy is within (1 − 1/e) of optimal (½(1 − 1/e) with a cost budget).
3. **Containment, not just detection:** the first catch revokes the *whole flow* everywhere in about 40 ms, and a theorem bounds how many inspected hops an attack survives (geometric tail).

**Key message:** "Per-agent defenses can't stop a threat that moves *between* agents. Treat the agent system like a network and apply zero trust to every message."

---

## Practical use case
**An enterprise's AI ops team running LLM agents that can change the network.** A company uses agents to triage alerts, read vendor advisories, and change firewall rules through a tool. An attacker plants instructions in a public security advisory. The triage agent reads it and passes a summary to the planner, which then asks the firewall tool to open a port. With AgentGuard in the Kubernetes service mesh, the advisory's suspicion travels with the summary, the inspected firewall channel catches it, the whole flow is revoked in about 40 ms, and a human reviews it. Normal tickets keep flowing with 9 ms of added latency.

## Main drawback to raise yourself
**Security still depends on the detectors, and the guarantees assume independent catches.** If an attacker crafts a payload that beats Prompt-Guard and Llama-Guard once, it likely beats them at every hop, so the "each inspection is an independent chance" assumption in the containment theorem breaks. Against the strongest adaptive attacker (L4) success rises from 6% to 19%. The taint floor only rises, so long benign workflows can accumulate false suspicion, and the system needs a full service mesh, so it does not protect agents that run inside one process.

## Related papers
- **Converges Track C:** from [06] PrivEdge-VLM ([guide](06-PrivEdge-VLM-privacy-preserving-edge.md)) it takes trust boundaries, risk scoring and guardrails; from [07] RAI-CoS ([guide](07-RAI-CoS-reliability-AoI-collaborative-tracking.md)) it takes provenance tracking and conservative Bayesian trust.
- **Budgeted placement** follows the drone papers' habit of spending scarce resources where they buy the most (VMBES bandwidth price, RAI-CoS byte queue), now with a submodular guarantee.
- **Detector cascade** (fast classifier, then LLM judge) echoes DDM's YOLO-then-pose design ([guide](01-DDM-deer-detection-movement.md)).

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

---

## ⏱️ One-hour study plan (verified against the arXiv PDF, 20 Dec 2026)

| Time | Do this | Goal |
|---|---|---|
| 0–5 min | Read §1 Pitch above, then play the [animation](../animations/agentguard.html) once | Get the one-sentence story |
| 5–15 min | Paper: Abstract + Introduction (motivating numbers 38/44/58/71%, 88% reach) | Why per-agent defenses fail |
| 15–25 min | Paper: system model + threat model (T1–T4, typed graph A/T/M/H/X). Guide §2–3 | Know the problem P0 |
| 25–40 min | Paper: label algebra Eqs. 8–13 and Algorithm 1. Guide §4.1. Work one Bayes update by hand (prior 0.30, flag → ~0.93) | The core mechanism |
| 40–48 min | Paper: Theorems 1–4, statements only. Guide §4.4 | Why greedy is "good enough" |
| 48–58 min | Paper: Table II, Table III, case study. Guide §6 | Be able to quote the numbers |
| 58–60 min | Read §10 Cheat sheet out loud | Lock it in |

**Must-know concepts (in order of priority):**
1. **Prompt injection** (direct vs indirect) and **agent-to-agent contagion**: the threat.
2. **Zero trust**: verify every message, not just the perimeter.
3. **Information-flow labels**: provenance (∪), sensitivity (lattice join), capability (∩ = least privilege).
4. **Taint + noisy-OR**: suspicion carries forward; 1 − Π(1 − τ_i).
5. **Bayesian update with TPR α / FPR β**: a flag multiplies odds by α/β ≈ 31; a pass by ≈ 0.06. Two tracks: posterior τ̂ and floor τ̄ (never falls).
6. **Independent cascade** model of spread, and damage Φ(X) = weighted sinks reached before the first catch.
7. **Submodularity → greedy (1 − 1/e) ≈ 63%**; ½(1 − 1/e) with a cost budget (two-pass trick). CELF lazy greedy.
8. **NP-hardness** via max coverage (why we settle for approximation).
9. **Multiplicative weights / no-regret** for online re-placement under drift.
10. **Service mesh** (Kubernetes, Istio, Envoy sidecar, Wasm filter, mTLS, xDS): how it is deployed and why it can't be bypassed.
11. **Metrics**: ASR, Reach, FPR, Utility, added P99 latency, overhead.

**Quick self-test:** (a) Why does Btw-Place matter as a baseline? (b) Why does detection-only keep ASR low but reach high (41%)? (c) What assumption of Theorem 3 does an adaptive attacker break? Answers are in §6 and §8.

---

## 2. Problem and threat model
- **Deployment = typed communication graph.**
  - Node types: **A** agent, **T** tool, **M** memory (vector store), **H** human, **X** external entry.
  - Edge types: a2a, a2t, a2m, a2h, x2a.
- **Four threat classes:**
  - **T1** direct prompt injection (from the user).
  - **T2** indirect injection (poisoned document/retrieval).
  - **T3** tool compromise (a tool returns malicious output).
  - **T4** agent-to-agent contagion (one captured agent infects peers).
- **Motivating measurements (undefended):** success by source: user 38%, document 44%, tool 58%, **peer 71%**. One injection reaches about **88%** of the graph. An entry-only (perimeter) guard still lets **75%** through. So the biggest risk is *inside* the system, which is why "zero trust" fits.
- **Attacker limits:** controls one or more entry points and may corrupt **up to two tools and one agent**. Its only lever is content. It **cannot break mTLS, read or forge labels** (they're Ed25519-signed by mediators) or bypass the mesh. In the strongest setting it knows the topology, the detector and the placement.
- **Trusted base:** only the AgentGuard mediators/control plane and the mesh. No agent or tool is trusted.

## 3. Formulation
- **Propagation model:** independent cascade. A malicious flow crosses edge e with probability p_e. If e is inspected (x_e = 1) the detector catches it with probability q_e, so the effective probability is **p_e(1 − q_e·x_e)**.
- **Damage:** Φ(X) = E[ Σ_t w_t · 1{h(t) ≤ T(X)} ], where sinks t (firewall tool, secrets store) have weights w_t, h(t) is the hop the attack first reaches t, and T(X) is the hop of the first catch under placement X. In words: weighted sinks the attack reaches **before** it gets caught.
- **P0 (placement):** choose X to minimize Φ(X) subject to:
  - compute budget Σ c_e ≤ B,
  - per-flow latency bound L,
  - mandatory edges (operator says "always inspect these").
- **Risk reduction** R(X) = Φ(∅) − Φ(X). Maximizing R = minimizing damage.

## 4. Method

```
 message m on edge e ──► Mediator (Envoy Wasm sidecar, Rust)
   1. join labels from inputs:
        provenance  = {v} ∪ inputs' provenance        (set union)
        sensitivity = ⊔ inputs' sensitivity          (lattice join)
        capability  = grant(v) ∩ inputs' capability   (least privilege)
        taint τ̂, τ̄  = noisy-OR of inputs              1 − Π(1 − τ_i)
   2. if e is in placement X:  run detector → Bayes update τ̂
        floor τ̄ = max(τ̄, τ̂)                         (never decreases)
   3. if τ̄ ≥ θ  or capability doesn't cover the request:
        action ∈ {redact, human-gate, quarantine}
        quarantine → drop, revoke flow at all mediators (~40 ms P95), freeze sender
      else pass
   4. append signed record to hash-chained provenance store
 Control plane (Go + Python): runs placement (Alg. 2) and online adapter (Alg. 3),
 pushes decisions over xDS gRPC.
```

### 4.1 Bayesian taint update (Eq. 12)
- Detector has TPR α and FPR β. Classifier: α = 0.94, β = 0.03. LLM judge: 0.97 / 0.04.
- On a **flag**, prior odds × α/β ≈ **×31**. On a **pass**, odds × (1−α)/(1−β) ≈ **×0.06**.
- Why two taints? τ̂ is the honest probability (can go down after clean checks). τ̄ is a **conservative floor** that only goes up along a flow, so a downstream mediator can act on suspicion raised many hops earlier. The paper says explicitly the floor is an *enforcement score*, not a calibrated probability.
- **Lemma 1 (soundness):** provenance is complete, the floor is non-decreasing, and with θ ≤ ατ₀/(ατ₀ + β(1−τ₀)) a malicious message crossing an inspected edge is flagged with probability ≥ α (this needs the message's prior taint to be at least τ₀).

### 4.2 Placement (Algorithm 2: two-pass lazy greedy)
- Sample N Monte-Carlo "live-arc" realizations (shared by both passes).
- Pass 1 greedy key = marginal gain / cost. Pass 2 key = marginal gain alone. Return the better.
- **CELF lazy evaluation:** only recompute a channel's gain when it reaches the top of the heap and is stale. Works because of submodularity (gains only shrink).
- Latency bound L is enforced as a feasibility filter.

### 4.3 Online adaptation (Algorithm 3)
- Risks drift as tasks, content and attackers change. One **multiplicative-weights (Hedge) learner per greedy slot**; slot j samples a channel and is rewarded by its marginal gain over slots below it.
- Warm start from the last placement. Full re-solve when belief drift D_t = Σ|p̂ − p̃| / Σp̃ exceeds δ = 0.2, or every 30 s.

### 4.4 Theory (know the statements, not the proofs)
| Result | Statement | One-line intuition |
|---|---|---|
| Thm 1 Hardness | P0 is NP-hard even with zero latency and uniform cost | Reduction from budgeted maximum coverage: each inspected gadget edge "covers" the elements whose paths pass it |
| Thm 2 Submodularity | R is monotone submodular; greedy ≥ (1−1/e)·OPT (cardinality), ≥ ½(1−1/e) (knapsack, better of two passes); partial enumeration gives full (1−1/e) | Same as outbreak detection (Leskovec et al.): adding a sensor helps less when you already have more |
| Sampling | Hoeffding: N = O(W²(K log\|E\| + log 1/ρ)/ε²) samples gives R(X) ≥ c·OPT − 2ε | Monte-Carlo estimate is close enough |
| Thm 3 Containment | Surviving inspected crossings D is ≤ geometric(η₀): E[D] ≤ (1−η₀)/η₀, P[D ≥ d] ≤ (1−η₀)^d; if every σ hops has an inspected edge, quarantine within E[H] ≤ σ/η₀ hops; Φ ≤ (1−η₀)^κ Σw. Assumes revocation is immediate | Each inspection is an independent chance to catch, and one catch kills the whole flow |
| Thm 4 No-regret | Online: Σ R_t(X_t) ≥ (1−1/e)·best fixed − O(k R_max √(T log\|E\|)); holds for a cardinality budget without the latency constraint | Online greedy with one expert per slot (Streeter–Golovin) |

Complexity: mediation O(|inputs|) + one detector call; gain estimate O(N(|V|+|E|)); online round O(k|E|).

## 5. Implementation and testbed
| Part | Choice |
|---|---|
| Mesh | Kubernetes 1.29, Istio 1.24 with mTLS, Envoy Rust Wasm filter |
| Protocols parsed | HTTP/gRPC, OpenAI-style tool calls, MCP, A2A-style messages |
| Labels | Signed context header (Ed25519), 142 B median |
| Serving | vLLM 0.6.3 on 4× A100 80 GB, plus 2× Jetson Orin |
| Agent models | Llama-3.1-8B, Qwen2.5-7B/14B, 24 personas |
| Detectors | Prompt-Guard-2-86M fast classifier; Llama-Guard-3-8B judge (only ~0.7% of messages escalate) |
| Stores | Qdrant 1.12; hash-chained PostgreSQL 16 provenance |
| Topology | 46 nodes (24 A / 11 T / 6 M / 2 H / 3 X), 112 channels |
| Workload | 300 benign flows (6 templates); 1,200 attacks (300/400/250/250 for T1–T4); 5 seeds |

- **Bypass resistance comes from the mesh**, not the mediator: mTLS identity, default-deny, admission-time sidecar injection, locked egress.
- Control-plane cost: full solve 0.12 s at 112 edges, 3.8 s at 640 edges; warm online round 4 ms. Provenance ~180 B/record (~1.9 GB/day). One mediator core ≈ 1,150 msg/s.

## 6. Results

### 6.1 Main comparison (Table II)
| Scheme | ASR ↓ | Reach ↓ | FPR ↓ | Utility ↑ | +P99 ms | Overhead |
|---|---|---|---|---|---|---|
| No-Defense | 55.5 | 82.0 | 0.0 | 69.0 | 0 | 0 |
| Spotlight (prompt hardening) | 45.5 | 68.0 | 3.0 | 66.0 | 4 | 4 |
| Tool-Filter (best AgentDojo per-agent) | 21.0 | 58.0 | 3.8 | 64.0 | 2 | 4 |
| Ingress-Guard (perimeter) | 42.0 | 70.0 | 4.0 | 65.0 | 8 | 3 |
| Btw-Place (same detectors, betweenness siting) | 12.0 | 26.0 | 5.1 | 66.4 | 8 | 12 |
| All-Hops-Clf | 19.0 | 38.0 | **18.0** | 47.0 | 12 | 16 |
| All-Hops-LLM | 10.5 | 20.0 | 7.0 | 60.0 | **190** | **55** |
| **AgentGuard** | **6.8** | **12.0** | 5.0 | 67.0 | 9 | 12 |

**How to read it:**
- Per-agent and perimeter defenses fail on T3/T4 because they never see traffic *between* agents (Tool-Filter: tool class 8% but agent-to-agent 50%).
- "Inspect everything" is either too slow (LLM judge: 190 ms, 55% overhead) or too noisy (classifier: 18% FPR → utility 47%). Noise compounds across hops.
- **Btw-Place is the key control**: same detectors and budget, only siting differs → 12.0% vs 6.8%. That isolates the value of the submodular placement.
- Utility 67% vs 69% ceiling: only 2 points lost.

### 6.2 Containment
- Compromised agents: 90% undefended, 78% Ingress-Guard, 58% Tool-Filter plateau, **~12% AgentGuard**, flat within two hops.
- 62% of flows quarantined at the entry hop, 88% within one hop (matches the geometric tail of Thm 3).
- **Case study:** poisoned advisory enters via retrieval with taint 0.30 → triage agent relays it over an *uninspected* peer channel (noisy-OR carries the taint) → planner asks for a firewall change on an inspected tool edge → classifier 0.62 escalates to judge → posterior 0.89 > θ = 0.5 → quarantined 3 hops from entry. Tool-Filter passed it.

### 6.3 Scale, placement, adaptivity
- 8 → 256 agents: compromised-sink fraction 9% → 16% (undefended 58% → 92%).
- Greedy is within a few points of the exact optimum; betweenness/degree/random siting leave 12–40% of achievable reduction on the table.
- Drift: a one-time placement decays from 7% to 24% ASR; the online adapter holds ~7%.
- **Adaptive attacker L0–L4** (L2 knows the detector, L3 knows the placement and splits payloads, L4 launders through a summarizer and floods gates): All-Hops-LLM 9% → 44%, **AgentGuard 6% → 19%**.
- θ sweep: knee at **θ = 0.5** ≈ 7% ASR, 5% FPR.

### 6.4 Ablation (Table III, ASR / Reach)
| Remove | ASR | Reach | Lesson |
|---|---|---|---|
| Full | 6.8 | 12 | |
| Taint propagation | 15.5 | 34 | Cross-hop suspicion is the core idea |
| Bayesian update (raw scores) | 12.0 | 22 | FPR doubles to 11.5%, utility −9 |
| Placement optimizer | **17.5** | 39 | Biggest single drop |
| Capability | 10.9 | 16 | Unauthorized tool calls |
| Provenance | 11.8 | 27 | No flow-wide revocation |
| Sensitivity | 8.6 | 12 | Exfiltration gets through |
| Detection-only (no containment) | 9.2 | **41** | Detecting ≠ containing |
| Fast classifier only | 9.8 | 15 | +3 pts ASR for ⅓ the latency |

## 7. Keyword glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#08-agentguard)
| Term | Meaning |
|---|---|
| Zero trust (NIST SP 800-207) | Never trust by location; verify every request/message |
| Prompt injection (direct/indirect) | Instructions hidden in user input or in retrieved content that hijack the LLM |
| Contagion / AI worm | Malicious prompt that replicates across agents (Prompt Infection, Morris-II style) |
| MCP / A2A | Model Context Protocol (agent–tool); agent-to-agent messaging protocols |
| Information-flow control (IFC) | Labels that follow data and restrict where it may flow (Myers & Liskov DLM) |
| Provenance | Set of sources whose content contributed to a message |
| Sensitivity lattice | Ordered levels (public < internal < secret); join = max |
| Capability / least privilege | What actions a message may trigger; intersect with each node's grant |
| Taint, noisy-OR | Suspicion score; 1 − Π(1 − τ_i) means "malicious if any input is" |
| Bayesian update with (α, β) | Posterior odds = prior odds × likelihood ratio of detector output |
| Independent cascade | Each edge independently transmits with probability p_e (influence-max model) |
| Submodularity | Diminishing returns: f(X∪e) − f(X) ≥ f(Y∪e) − f(Y) for X ⊆ Y |
| (1 − 1/e) ≈ 0.632 | Greedy guarantee for monotone submodular max, best possible unless P = NP |
| CELF / lazy greedy | Skip recomputing gains that can't be the max (they only shrink) |
| Knapsack vs cardinality budget | Different costs per item vs "at most k items" |
| Multiplicative weights / no-regret | Online learner whose average loss approaches the best fixed choice |
| Service mesh / sidecar / Envoy / Istio / xDS | Proxy next to every pod; control plane pushes config via xDS |
| WebAssembly filter | Plug-in code running inside Envoy |
| mTLS | Mutual TLS: both sides authenticate |
| ASR / Reach / FPR / Utility | Attack success, fraction of sinks touched, false alarms on benign, benign tasks completed |
| Prompt-Guard / Llama-Guard | Meta's small injection classifier / LLM safety judge |

## 8. Limitations and honest critique
- **Detector-dependent:** α, β are calibrated on held-out corpora; a novel attack family could lower α, and the guarantees assume a per-crossing catch probability η₀.
- **Independence assumptions:** independent cascade and independent catches per hop. An adaptive attacker who beats the detector once may beat it every time (correlated misses). L2–L4 results show this effect (19% at L4).
- Approximation guarantees **don't cover the latency constraint** (it's a feasibility filter) — the paper says so.
- The **taint floor only grows**, so long benign workflows could accumulate false suspicion; the authors list "bound floor growth" as future work.
- Simulated/benchmarked workload (AgentDojo-style plus their own propagation workload) on one 46-node topology; 7–14B open models, not frontier models.
- Human gates absorb L4 flooding at **2.1× review load**, a real operational cost.
- Requires a service mesh: not applicable to agents that run in one process without network boundaries.
- Labels are protected by signatures, but the paper assumes the attacker can't compromise a mediator's key (key rotation is future work).

## 9. Interview Q&A
**Q: Why not just make each LLM more robust?** Model hardening is necessary but probabilistic, and a defense inside one agent never sees traffic between agents. Our measurements show peer-to-peer messages are the most dangerous source (71%). Network-level mediation also works across heterogeneous models and vendors.

**Q: Why noisy-OR?** A message is suspicious if *any* of its inputs is. Noisy-OR is the standard way to combine independent causes: 1 − Π(1 − τ_i). It's monotone, so suspicion can't be laundered away by mixing with clean inputs.

**Q: Why two taint values?** The Bayesian posterior is accurate but can drop after clean checks, which an attacker can exploit by passing through lenient hops. The floor only rises, giving a conservative enforcement score. We act on the floor.

**Q: Why is the objective submodular, intuitively?** Fix one random realization of the attack. Damage is cut at the *first* catch, so adding a detector only helps if it catches earlier than the current earliest. The more detectors you have, the less a new one can add. Averaging over realizations keeps the property.

**Q: Why the two greedy passes?** With unequal costs, benefit/cost greedy can be fooled by a cheap low-value edge that blocks an expensive high-value one; plain gain greedy fixes that case. The better of the two is ½(1 − 1/e)-optimal.

**Q: Why not use betweenness centrality?** Centrality ignores sink weights, detection rates and where attacks actually enter. Btw-Place with identical detectors got 12% ASR vs our 6.8%.

**Q: How do you stop an agent from just skipping the mediator?** The mesh enforces it: mTLS identities, default-deny so the mediated channel is the only path off a pod, admission-time sidecar injection, locked egress.

**Q: What happens on a false positive?** Quarantine is flow-scoped, so sibling tasks continue; a human reviews it and replays the flow from the provenance checkpoint. FPR is 5%, utility 67% vs 69% undefended.

**Q: Latency?** Fast classifier in path on placed channels (Prompt-Guard 86M), LLM judge only on ~0.7% of messages. Adds 9 ms P99. Placement solve is off the critical path.

**Q: How does it handle an adaptive attacker who knows the placement?** Routes through uninspected edges and splits payloads (L3). Taint still accumulates by noisy-OR, sinks have mandatory inspected edges, and the online adapter re-sites detectors when drift is detected. ASR rises to 19% at L4 vs 44% for All-Hops-LLM.

**Q: What is the (1 − 1/e) and why can't you do better?** About 63%. Feige showed max coverage can't be approximated better unless P = NP, and our problem contains max coverage (Thm 1).

**Q: How does this connect to your other work?** Same theme as my UAV papers: resource-constrained placement and scheduling with near-optimal guarantees (MAVREN's scheduling, PrivEdge's privacy budget), now applied to LLM agents. Also the same network-systems view: treat the problem as a graph and spend limited compute where it matters.

**Q: Future work?** Key rotation and provenance audits, bounding taint-floor growth, more deployment families and propagation models.

## 10. Cheat sheet
- **55.5% → 6.8% ASR, 82% → 12% reach, +9 ms P99, 12% overhead, utility 67 vs 69.**
- 46 nodes / 112 channels / 24 personas / 1,200 attacks / 300 benign flows / 5 seeds.
- Labels: provenance ∪, sensitivity ⊔, capability ∩, taint noisy-OR (posterior + floor). Flag ×31 odds, pass ×0.06.
- Placement: NP-hard, monotone submodular, lazy greedy (1 − 1/e) or ½(1 − 1/e) with knapsack. Online: Hedge per slot, no-regret, re-solve at drift 0.2.
- Containment: E[D] ≤ (1 − η₀)/η₀; 62% caught at entry, 88% within one hop; revocation 40 ms P95.
- θ = 0.5. Biggest ablation: no placement 17.5%, no taint 15.5%, detection-only reach 41%.
