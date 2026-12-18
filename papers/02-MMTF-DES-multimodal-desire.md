# MMTF-DES: Fusion of Multimodal Transformers for Desire, Emotion and Sentiment

> **Aziz, A., Chowdhury, N. K., Kabir, M. A., Chy, A. N., & Siddique, M. J.** "MMTF-DES: A fusion of multimodal transformer models for desire, emotion, and sentiment analysis of social media data." *Neurocomputing* 623 (2025), 129376. arXiv:2310.14143. **About 30 citations, your most-cited paper.**
>
> **Your role:** 5th (last) author, from Southern Illinois University. Lead: Abdul Aziz (Univ. of Chittagong). ⚠️ Before an interview, write down in one sentence exactly what *you* did (e.g., experiment design, baseline runs, error analysis, writing or revision). Interviewers often ask "what was your contribution?" on multi-author papers.

🎬 **Animation:** [`animations/mmtf-des.html`](../animations/mmtf-des.html)

---

## 1. Pitch it

**30 seconds:** Social media posts pair an image with text, and the goal is to read the *desire* behind them (family, romance, curiosity and so on), along with the sentiment and emotion. We fed each image-text pair into **two vision-language transformers, ViLT and VAuLT**, concatenated their pooled embeddings (**early fusion**) and trained with **multi-sample dropout**. On the MSED benchmark we beat the previous best (BERT+ResNet) by **+3% macro-F1 on sentiment, +2.2% on emotion and about 1% on desire**.

**Why two models?** They share the same architecture but use different text encoders. ViLT uses BERT. VAuLT feeds **BERTweet** (pretrained on tweets) into ViLT. The task is text-dominated, so two different "readers" of the text give complementary features.

---

## Practical use case
**Content understanding for brands, platforms and mental-health monitoring.** A social platform or marketing team wants to know not just whether a post is positive, but *what the person wants*: travel and tranquility, romance, family, social contact. MMTF-DES reads the photo and caption together, so a beach photo captioned "finally some peace" is classified as *tranquility* rather than generic positive. This can drive ad targeting, recommendation ("show calm travel content"), or flagging posts with *vengeance* desire and anger for moderators to review.

## Main drawback to raise yourself
**Two full transformers for one prediction is expensive, and the gain over the best single model is small on desire.** Running ViLT and VAuLT (with BERTweet inside) roughly doubles inference cost and memory, but desire macro-F1 improves only from 81.45 (VAuLT alone) to 83.11. The models are also trained separately for each task (three models in total, not one multi-task model) on one English dataset (MSED), so it's unclear how well it transfers to other platforms or languages.

## Related papers
- **Conceptual bridge to Track B:** ViLT/VAuLT fuse image and text the same way the VLMs in [03] MAVREN ([guide](03-MAVREN-VLM-on-UAV-scheduling.md)), [04] VMBES and [06] PrivEdge do. Use this paper to explain how VLMs work inside (patch embeddings, joint attention, fusion).

Full map: [PAPER-CONNECTIONS.md](../PAPER-CONNECTIONS.md) · animation: [`animations/connections.html`](../animations/connections.html)

---

## 2. Problem

- **Multimodal human desire understanding** (MSED dataset, Jia et al., NAACL 2022). Each sample has an **image + title + caption**, with three labels:
  - **Sentiment (3):** positive / neutral / negative
  - **Emotion (6):** happiness, sad, neutral, disgust, anger, fear
  - **Desire (7):** family, romance, vengeance, curiosity, tranquility, social-contact, none
- **The gap:** earlier baselines encoded image and text *separately* (e.g., BERT for text, ResNet for image) and fused them at the end. That misses **intra-modal** (inside a pair) and **inter-modal** relationships. Pairwise image-text encoding fixes that.

## 3. Contributions
1. **MMTF-DES:** a unified architecture that jointly fine-tunes ViLT and VAuLT on image-text pairs.
2. **Multi-sample dropout** for faster convergence and better generalization.
3. Analyses: **early vs late fusion**, component ablation, modality dominance and error analysis.
4. A **new binary desire task** (desire vs no desire).

## 4. Method, step by step

```
Title + Caption ─► "[CLS] title [SEP] caption [SEP]" ─┐
Image ─► 32×32 patches ─► linear projection ─► [CLS] p1..pN ─┤
                                                              ├─► ViLT (BERT tokenizer, ViT-B/32) ─► pooler V_pool (768)
                                                              └─► VAuLT (BERTweet → ViLT)         ─► pooler VA_pool (768)
IFV = V_pool ⊕ VA_pool  (concat = EARLY fusion, 1536-d)
 └─► Dropout D0 ─► Multi-Sample Dropout (3 masks: p=0.1,0.2,0.3, shared FC) ─► average logits/loss ─► class
```

- **ViLT** (Vision-and-Language Transformer, Kim et al. 2021): **no CNN and no region detector**. Image patches are linearly embedded like ViT and fed with text tokens into one transformer. 12 layers, hidden 768, 12 heads, patch 32. Pretrained with **ITM** (image-text matching) and **MLM** (masked language modeling). At least 4× faster than region-feature VLP models. Checkpoint: `dandelin/vilt-b32-mlm`.
- **VAuLT** (Chochlakis et al. 2022): ViLT starts from ViT weights, so its language understanding is weak. VAuLT **swaps ViLT's text embeddings for the output of a large language model**, trained jointly. In this paper the LM is **BERTweet** (`vinai/bertweet-base`) because MSED is social media text.
- **Early fusion:** concatenate the two **pooler outputs** *before* further dense layers, so later layers learn the cross-model combination. **Late fusion** = each vector passes through its own dense layers, then gets concatenated.
- **Multi-sample dropout (Inoue 2019):** apply several different dropout masks to the same feature vector and pass each through the **same** (weight-shared) classifier. Average the losses. It's like evaluating several thinned networks per step, which gives faster convergence and less overfitting.
- **Objective:** maximize the log-likelihood of each task's label (three separate single-task models, not multi-task).
- **Training:** PyTorch with HuggingFace on Google Colab. Grid search on validation. **5 epochs, max length 40, dropout 0.5 (0.7 for desire), batch 4–8**. Keep the best validation-loss checkpoint and use a fixed seed.

## 5. Keywords glossary

> Plain-English explanations of these terms, with why each matters in this paper: [TECHNICAL-TERMS.md](../TECHNICAL-TERMS.md#02-mmtf-des)

| Term | Meaning |
|---|---|
| **Multimodal** | Uses more than one input type (here image + text) |
| **VLP** | Vision-Language Pretraining |
| **ViT** | Vision Transformer: image → patches → tokens → transformer |
| **ViLT** | Single-stream VL transformer with no CNN or region features |
| **VAuLT** | ViLT plus an external LM (BERTweet) supplying the text embeddings |
| **BERTweet** | RoBERTa-style LM pretrained on 850M English tweets |
| **[CLS] / [SEP]** | Special tokens: the sequence summary token and the separator |
| **Pooler output** | [CLS] hidden state passed through dense + tanh. A fixed-size embedding of the whole input |
| **Early vs late fusion** | Combine features before vs after the modality- or model-specific processing |
| **Multi-sample dropout** | Several dropout masks per step, shared head, averaged loss |
| **ITM / MLM** | Image-Text Matching and Masked Language Modeling pretraining objectives |
| **Macro-F1** | Mean of per-class F1. Treats rare classes (disgust, vengeance) equally. Right for imbalanced data |
| **Modality dominance** | Which input type carries most of the signal (here: **text**) |
| **MSED** | Multimodal Sentiment, Emotion and Desire dataset: 9,190 pairs (6,127 / 1,021 / 2,024 train/val/test) from Twitter, Getty and Flickr |

## 6. Experiments and results

### Baselines by modality (macro-F1)
| Task | BERTweet (text) | ResNet (image) | ViLT (multimodal) |
|---|---|---|---|
| Sentiment | 82.49 | 70.64 | **85.81** |
| Emotion | 78.34 | 56.40 | **80.81** |
| Desire | **78.86** | 49.20 | 77.78 |

**Read:** image-only models are far behind, so **this task is text-dominated**. That's why the authors diversified the *text* encoder (BERT vs BERTweet) instead of adding another vision model.

### Early vs late fusion (macro-F1)
| Task | Early | Late |
|---|---|---|
| Sentiment | **88.44** | 87.39 |
| Emotion | **84.26** | 79.96 |
| Desire | **83.11** | 78.47 |

Early fusion wins by 1 to 4.6 points. The gap is biggest on the harder, finer-grained tasks.

### Final results (Table 6)
| Task | P | R | **Macro-F1** | Acc |
|---|---|---|---|---|
| Sentiment | 88.27 | 88.68 | **88.44** | 88.44 |
| Emotion | 84.39 | 84.64 | **84.26** | 84.13 |
| Desire | 84.23 | 82.01 | **83.11** | 86.97 |

Desire accuracy (86.97) is much higher than its macro-F1 (83.11) because the "none" class is 48% of the data. Accuracy is inflated by the majority class, which is why macro-F1 is the primary metric.

### Ablation: single model vs fusion (macro-F1)
| | ViLT | VAuLT | **MMTF-DES** |
|---|---|---|---|
| Sentiment | 85.81 | 84.94 | **88.44** |
| Emotion | 80.81 | 81.47 | **84.26** |
| Desire | 77.78 | 81.45 | **83.11** |

Each model wins somewhere (ViLT on sentiment, VAuLT on emotion and desire), and the fusion beats both everywhere. The errors are complementary.

### Multi-sample dropout ablation
With MSD: +1.32 (sentiment), +1.72 (emotion), +2.22 (desire) macro-F1. About **+1.7** on average.

### vs state of the art (macro-F1)
| Task | Multimodal Transformer | M3GAT | BERT+ResNet (prev. best) | **Ours** |
|---|---|---|---|---|
| Sentiment | 83.50 | 84.85 | 85.81 | **88.44 (+~3)** |
| Emotion | 81.53 | 81.97 | 82.42 | **84.26 (+~2.2)** |
| Desire | 80.92 | – | 82.28 | **83.11 (+~1)** |

### New binary desire task
Desire (6 classes merged) vs none: **90.21 macro-F1**.

## 7. Limitations and weak spots
1. **One dataset (MSED)** and English only. Generalization isn't tested.
2. **Two full transformers** roughly double the compute and memory. No latency or parameter count is reported.
3. **Gains are modest** on desire (+0.8 F1) and there are **no significance tests or seed variance**. A tough interviewer may ask whether +1% is within noise.
4. **Hyperparameter wording mismatch:** the text says the learning rate is about 3e-5, but Table 3 lists about 3e-3. Know that the table is what's reported.
5. Three **separate** single-task models. A multi-task head sharing the encoder might be more efficient and exploit the desire → emotion → sentiment links the paper itself argues for.
6. Images help less than you'd hope (image-only F1 is about 49 on desire). Better visual grounding (e.g., CLIP, BLIP-2 or region features) is future work.

## 8. Likely interview questions

**Q1. What's the core idea, in one line?** Encode each image-text pair jointly with two vision-language transformers that read the text differently, concatenate their embeddings early, and regularize with multi-sample dropout.

**Q2. Why early fusion and not late?** Early fusion lets the classifier layers learn interactions between the two models' features from the start. With late fusion, each branch is already compressed toward its own decision before combining. Empirically early fusion wins by up to 4.6 F1.

**Q3. What's the difference between ViLT and a CLIP or BERT+ResNet pipeline?** BERT+ResNet are two separate encoders fused at the end (no cross-attention). CLIP is a dual encoder aligned by contrastive loss, again with no token-level cross-attention. ViLT is **single-stream**: image patches and words go through the same self-attention layers, so every word can attend to every patch.

**Q4. Why is ViLT so fast?** It drops the CNN backbone and the object detector (Faster R-CNN region features). A linear patch projection is cheap, so most of the compute is the transformer itself.

**Q5. Explain multi-sample dropout.** After the shared feature vector, create K dropout copies with different masks (here 3, with p = 0.1/0.2/0.3). Each goes through the same FC layer. Average the K losses. Gradients reflect several sub-networks per step, so it converges faster and generalizes better. At inference dropout is off, so there's no extra cost.

**Q6. Why macro-F1?** The classes are imbalanced (e.g., 2,969 "none" vs 245 "tranquility" in train). Macro-F1 averages per-class F1, so rare classes count equally. Accuracy would reward predicting the majority.

**Q7. What did modality-dominance analysis show?** Text models beat image models by 20–30 F1. So the authors diversified the text side: BERT in ViLT and BERTweet in VAuLT.

**Q8. How would you make it production-ready?** Distill the two-model ensemble into one student. Use a shared encoder with three task heads (multi-task). Quantize. Monitor drift, because social media language changes fast.

**Q9. Is +1% on desire meaningful?** On a 2,024-sample test set a 1-point change can be noise. I'd want multiple seeds and a paired bootstrap or McNemar test. The ablations do consistently point the same way, though.

**Q10. How could you exploit the task relationships?** Multi-task learning with a shared encoder, or a hierarchical setup: predict desire first and condition emotion and sentiment on it.

## 9. Cheat sheet
- MSED: 9,190 image-text pairs. 3 / 6 / 7 classes.
- ViLT (BERT tokenizer, ViT-B/32) + VAuLT (BERTweet → ViLT) → concat poolers → dropout → MSD(3) → head.
- **88.44 / 84.26 / 83.11 macro-F1** (sentiment / emotion / desire). Binary desire: 90.21.
- Early > late fusion. Fusion > each single model. MSD adds about +1.7.
- Beats BERT+ResNet by +3 / +2.2 / +1.
