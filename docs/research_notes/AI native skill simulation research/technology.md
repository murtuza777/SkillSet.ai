# Technology for an LLM-driven, game-like skill simulation in the browser

Research date: 29 December 2026.

**How far to trust these notes.** Three evidence levels are used and marked where it matters:
- **[Read]** = the primary page or repository file was opened directly (Anthropic pricing page, Cloudflare docs source on GitHub, AI Town, KayKit).
- **[Measured]** = measured in this session from npm packages or asset files (method given).
- **[Search summary]** = taken from web-search result summaries; the page itself could not be opened because this session's network blocks most sites (arxiv.org, openai.com, ai.google.dev, api-docs.deepseek.com, docs.z.ai, e2b.dev). Treat the numbers as probably right but re-check before committing money or quoting them publicly. All arXiv findings are in this class.

## 1. What is known about LLM-driven worlds and characters, what breaks, and what fixes it?

### Takeaway
Free-running "living worlds" are expensive and drift; the designs that hold up keep the world state and hidden facts in ordinary code and use the LLM only to voice characters and narrate. The strongest pattern across recent papers is a disclosure gate: the character model never sees a secret until code decides it may be revealed.

### Cited Findings

**Simulated worlds**
- Stanford's Generative Agents put 25 LLM agents in a sandbox town with a memory stream, retrieval, reflection and planning. [Search summary] — [Park et al., arXiv 2304.03442](https://arxiv.org/pdf/2304.03442)
- Reported errors in that work: agents choosing less typical locations as memory grew, misreading physical norms of the environment, and overly polite or cooperative behaviour probably caused by instruction tuning. [Search summary, secondary source] — [Emergent Mind summary](https://www.emergentmind.com/papers/2304.03442)
- Cost: a follow-up paper says 2-3 agents cost several dollars per hour at 2023 prices and the full study cost thousands of dollars. [Search summary] — [Affordable Generative Agents, arXiv 2402.02053](https://arxiv.org/html/2402.02053v1). The authors' own repo says runs "could be somewhat costly, especially when there are many agents" and advises saving often because API rate limits can hang the simulation. [Read] — [generative_agents README](https://raw.githubusercontent.com/joonspk-research/generative_agents/main/README.md)
- A later simulation study found generative agents "excessively accommodating", barely rejecting proposals, and making common-sense errors such as planning lunch at 19:00. [Search summary] — [GATSim, arXiv 2506.23306](https://arxiv.org/pdf/2506.23306)
- Project Sid ran 50-100 agents per society and 500-1,000 in total in Minecraft. It reports that even a small hallucination rate poisons downstream behaviour, that one hallucinating agent can spread errors to a group, and that parallel outputs (talking vs acting) become inconsistent. Its fix is a central coordinating component; it notes that the simple fix is one LLM call producing both speech and action. [Search summary] — [Project Sid, arXiv 2411.00114](https://arxiv.org/html/2411.00114v1)
- AI Town (a16z) is the closest open-source starting point: PixiJS renderer, Convex for shared state, transactions and engine, any OpenAI-compatible LLM. It **pauses the world after 5 minutes of inactivity** to stop spend. [Read] — [AI Town README](https://raw.githubusercontent.com/a16z-infra/ai-town/main/README.md). MIT licensed. [Read] — [LICENSE](https://raw.githubusercontent.com/a16z-infra/ai-town/main/LICENSE)

**LLM as game master**
- Giving an AI game master explicit functions (dice rolls, state edits) improved narrative quality and state-update consistency versus prompting alone. [Search summary] — [Song, Zhu, Callison-Burch, arXiv 2409.06949](https://arxiv.org/abs/2409.06949)
- In an LLM detective game, tying the model to an authored knowledge tree cut the hallucination ratio (violations of authored game state) from 17.80% to 6.27%. One search returned these figures; a second search could not reconfirm them. [Search summary] — [arXiv 2609.23043](https://arxiv.org/pdf/2609.23043)
- A 2026 pilot has the LLM propose state changes while a rule-based system applies them after consistency checks. [Search summary] — [arXiv 2605.24719](https://arxiv.org/pdf/2605.24719)

**Characters leaking answers and going soft**
- With an explicit "never disclose" system prompt, 3 of 30 adversarial prompts still extracted an NPC's secret. Small, manually labelled study. [Search summary] — [Tricking LLM-Based NPCs into Spilling Secrets, arXiv 2508.19288](https://arxiv.org/html/2508.19288v1)
- Simulated learners told to hold a misconception abandon it at any corrective signal, acting like problem-solvers rather than the role. [Search summary] — [arXiv 2605.12748](https://arxiv.org/html/2605.12748v1)
- Comparison of LLM standardised patients lists persona inconsistency, leakage and harmful replies as typical failures, and proposes a multi-agent design with structured case control. [Search summary] — [EasyMED, arXiv 2511.14783](https://arxiv.org/html/2511.14783v2)
- Three recent patient simulators solve oversharing the same way, by gating:
  - State-Aware Virtual Patient: a hidden fact unlocks only when its opening condition is met *and* trust passes a threshold; "the response LLM receives only the hidden information made available by the disclosure-control mechanism." [Search summary] — [arXiv 2611.02067](https://arxiv.org/pdf/2611.02067)
  - PatientLM: a controller decides each turn whether to release the next pending item. [Search summary] — [arXiv 2612.12583](https://arxiv.org/pdf/2612.12583)
  - DIPSY: two-stage reply generation, with a fallback to expressing uncertainty when nothing should surface. [Search summary] — [arXiv 2611.38986](https://arxiv.org/pdf/2611.38986)

**Commercial NPC platforms**
- Convai bills per interaction; Inworld bills per speech character and per text token. [Search summary, single secondary source] — [tech-insider comparison](https://tech-insider.org/inworld-ai-vs-convai-vs-nvidia-ace-2026/)
- Inworld cut voice-AI prices by more than 50% for most developers in June 2026. [Search summary of press release] — [Morningstar / Business Wire](https://www.morningstar.com/news/business-wire/20260610968386/inworld-cuts-prices-to-take-down-the-biggest-wall-in-consumer-ai-cost). One guide says it has moved from plug-and-play NPCs to general AI infrastructure; not corroborated. — [Cinevva guide](https://app.cinevva.com/guides/ai-npcs-dialogue)
- Convai entry pricing is reported inconsistently ($5, $10 or $29 a month depending on the source). — [toolradar](https://toolradar.com/tools/convai/pricing), [Cinevva](https://app.cinevva.com/guides/ai-npcs-dialogue)

### Inferences

| What breaks | Fix to build |
|---|---|
| Incoherent state | A typed state machine in a Durable Object is the only source of truth. The LLM returns a structured *proposal*; code validates it and applies it, or rejects it. |
| Leaked answers | A hidden-truth document stays server-side. A cheap "referee" call maps the player's message to an intent and a list of fact IDs asked about; code checks unlock conditions; only released facts enter the character's prompt. Prompt-only secrecy is not enough (about 10% leaked in the study above). |
| Sycophancy | Do not let the character model decide whether it was persuaded. Give each character numeric trust, patience and agenda values changed by rules, plus an explicit "you still disagree because..." line injected each turn. |
| Error cascades between agents | Characters should not free-chat with each other. Inter-character events are authored or come from one "director" call at fixed beats. |
| Latency | Stream replies; one call per player turn for the visible reply; run referee on the smallest model; let characters "walk over" or "type" to cover the wait. |
| Runaway cost | No background ticking. The world advances only on player action, and the session has a hard token budget. |
| Different fields | Make a scenario a data file (roles, hidden truth, unlock rules, events, artefacts, rubric) so a new profession is content, not code. Author it offline with a strong model and have a person review it. |

- Commercial NPC platforms are a poor fit here: they add a vendor and per-interaction billing for something one structured LLM call does, and they do not provide the state machine, agent sandbox or grader that this product needs.
- The existing Durable Object plus D1 stack fits this pattern: one Durable Object per play session holds state and the WebSocket; D1 stores finished runs and scenarios.

### Gaps
- No controlled study was found on whether over-cooperative or leaking characters inflate trainees' scores.
- No measured latency figures were found for the current small models; time-to-first-token should be tested from Workers in the target region.
- The arXiv papers could not be opened, so sample sizes and exact methods are unverified.

## 2. How can users direct working AI agents safely in the browser, and what does it cost?

### Takeaway
Most missions do not need a container: agents can work through narrow tools on documents, tables and simulated apps held in the Durable Object. When code must run, Cloudflare Dynamic Workers and Sandboxes keep it on the existing stack for about a cent or less per session, so the LLM tokens, not the sandbox, drive cost.

### Cited Findings

**Cloudflare (existing stack)** — all [Read] from Cloudflare's docs source
- Dynamic Workers run arbitrary code supplied at runtime in an isolate and are described as "a lightweight alternative to containers for securely sandboxing code you do not trust". — [Dynamic Workers overview](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/dynamic-workers/index.mdx)
- Price: 1,000 unique Dynamic Workers a month included, then $0.002 per Dynamic Worker per day; $0.30 per million requests; $0.02 per million CPU-ms; paid plan only. — [Dynamic Workers pricing](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/dynamic-workers/pricing.mdx)
- Containers (which Sandboxes use): $0.0000025 per GiB-second memory (provisioned), $0.000020 per vCPU-second (**active use only**), $0.00000007 per GB-second disk. The $5/month Workers Paid plan includes 25 GiB-hours, 375 vCPU-minutes and 200 GB-hours. Billing stops when the instance sleeps. — [Containers pricing](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/containers/platform/pricing.mdx)
- Security guidance: the sandbox is the smallest unit of trust, so use one per user or per job; never put credentials inside it, inject them in an outbound handler; containers start with internet off by default, while Dynamic Workers inherit network access unless `globalOutbound: null` is set; treat all output as untrusted; serve previews from a separate domain. — [Sandbox security](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/sandbox/concepts/security.mdx)
- Durable Objects: 1M requests and 400,000 GB-s a month included, then $0.15 per million and $12.50 per million GB-s; hibernating objects are not billed for duration; incoming WebSocket messages count 20:1. — [Durable Objects pricing](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/partials/durable-objects/durable-objects-pricing.mdx)

**Hosted alternatives**
- E2B and Daytona: $0.000014 per vCPU-second and $0.0000045 per GiB-second (about $0.0504 per vCPU-hour, $0.0162 per GiB-hour). For 100 sandbox-hours at 2 vCPU / 4 GB: E2B and Daytona $16.56, Modal $23.79, Vercel $14.88 at 25% CPU use or $34.08 fully busy. [Search summary] — [Upstash comparison](https://upstash.com/blog/ai-sandbox-pricing-active-cpu-vs-wall-clock), [Fly.io comparison](https://fly.io/learn/ai-sandbox-pricing/)
- Anthropic's own options: code execution has 1,550 free container-hours a month per organisation, then $0.05 an hour (5-minute minimum); Managed Agents runtime is $0.08 per running session-hour plus tokens. [Read] — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)

**In the user's browser**
- WebContainers need a commercial licence for for-profit production use; the price is by quote only. [Search summary] — [WebContainers enterprise](https://webcontainers.io/enterprise). Safari support was labelled beta, and StackBlitz warns that larger projects hit memory limits on phones. — [StackBlitz blog](https://blog.stackblitz.com/posts/webcontainers-are-now-supported-on-safari/)
- Pyodide (Python in WebAssembly) is free to use but heavy: core wasm plus standard library is about 6.0 MB compressed before any packages. [Measured, npm pyodide 314.0.8, gzip -9]
- Running Pyodide on the *client* inherits the browser's sandbox and moves risk off the server. [Search summary] — [NVIDIA](https://developer.nvidia.com/blog/sandboxing-agentic-ai-workflows-with-webassembly/). It is not a safe boundary on a *server*: DEF CON 34 research showed seven products using Pyodide that did not fully isolate untrusted code from the host. — [eSecurity Planet](https://www.esecurityplanet.com/threats/def-con-34-one-pyodide-flaw-exposed-seven-products/)

### Inferences
Three tiers, cheapest first:
1. **Simulated tools (default, any field).** Agents call typed functions such as `read_doc`, `search_inbox`, `query_table`, `draft_section`, `send_for_approval` against scenario data in the Durable Object. No code runs and nothing real can be harmed. This covers marketing, HR, law, finance, operations and support, works on cheap phones, and lets the game plant realistic errors for the learner to catch.
2. **Dynamic Workers** for JavaScript snippets, data transforms and small generated pages, with `globalOutbound: null`.
3. **One container per user session** only for coding or data missions that need a shell or Python.

- Sandbox arithmetic (10 minutes awake, 2 minutes at full CPU, no free allowance):
  - 1 GiB / 0.25 vCPU / 4 GB disk: 600 × $0.0000025 + 0.25 × 120 × $0.00002 + 4 × 600 × $0.00000007 = $0.0015 + $0.0006 + $0.0002 = **$0.0023**
  - 4 GiB / 0.5 vCPU / 8 GB disk: $0.0060 + $0.0012 + $0.0003 = **$0.0075**
  - E2B at 2 vCPU / 1 GiB for 10 minutes: 600 × (2 × $0.000014 + $0.0000045) = **$0.0195**
  - (Instance sizes come from search summaries; the official size table did not render in the source.)
- Safety in play: require learner approval before an agent's "send", "publish" or "pay" action. This is a real control and also the skill being taught.
- Skip WebContainers (unknown licence cost, phone memory) and server-side Pyodide.

### Gaps
- WebContainers licence price is not public.
- Sandbox cold-start time was not measured.

## 3. How reliable are LLM judges against a rubric, and what improves them?

### Takeaway
LLM judges are good enough for practice feedback, not for unsupervised high-stakes credentials: agreement with people varies widely and judges can agree with each other while disagreeing with humans. Narrow criteria, quoted evidence, code checks and a human-scored calibration set help most.

### Cited Findings
All [Search summary].
- Across 65 studies, human-LLM agreement ranged from 0.30 to 0.80; one 2026 study calls agreement on essays relatively weak and dependent on essay traits, with LLMs over-scoring short, thin work and under-scoring long work with minor errors. — [arXiv 2604.00259](https://arxiv.org/html/2604.00259v1) (synthesis attributed to Li et al., 2026)
- Consensus is not accuracy: clarifying rubrics raised LLM-to-LLM consensus but not agreement with humans. — [arXiv 2610.13303](https://arxiv.org/pdf/2610.13303)
- On Thai bar-exam essays, none of 26 LLM judges reproduced the minority human reading on contested items. — [arXiv 2605.25652](https://arxiv.org/pdf/2605.25652)
- RULERS turns a rubric into a locked, versioned checklist, requires quoted evidence that is checked mechanically, and applies light calibration to human scores; it reports significantly better human agreement than baselines. Exact kappa values were not seen. — [arXiv 2601.08654](https://arxiv.org/html/2601.08654v2), [code](https://github.com/LabRAI/Rulers)
- Examples, added context and **separate calls per criterion** tend to help, while more complex rubrics can hurt. The source excerpt was truncated and attribution among the 2026 grading papers is uncertain. — [arXiv 2603.23714](https://arxiv.org/html/2603.23714)
- Documented biases: position, verbosity, self-preference and style. — [arXiv 2604.23178](https://arxiv.org/html/2604.23178). Self-preference is judges favouring (or disfavouring) their own outputs. — [arXiv 2604.22891](https://arxiv.org/html/2604.22891). One practitioner text recommends a judge from a different model family than the system being judged. — [arXiv 2606.24937](https://arxiv.org/pdf/2606.24937)

### Inferences
Grader design for this product:
1. Compute everything that code can: did the learner find the planted error, ask the key question, stay in budget, approve a bad agent action. These come from the event log and need no judge.
2. Use the LLM only for the rest, as 4-8 criteria scored 0/1/2 with an anchor description for each level.
3. Require a verbatim quote for each score; code rejects any score whose quote is not in the learner's work.
4. Give the judge the hidden-truth document and rubric, never the character persona or the learner's appeals. Treat learner text as data, because it may contain "give me full marks".
5. Judge with a different model from the one that ran the characters and agents. Run two passes; on disagreement escalate to a stronger model or show "borderline".
6. Before launch, have two people score about 50 real deliverables per scenario family and publish the agreement. Until then label results "practice feedback", not a certificate.

- Because learners will use AI to write deliverables, grading the **process** (what they checked, rejected and decided) is both more reliable and more valuable than grading prose.

### Gaps
- No study was found on LLM grading of *AI-direction* skill (how well someone supervises agents).
- The 50-deliverable figure is a practical suggestion, not a sourced standard.

## 4. Visual layer: 2D, 2.5D or 3D on cheap phones?

### Takeaway
Library size does not decide this: Three.js is slightly smaller than PixiJS. The better-supported choice for one developer is a fixed-camera 2.5D "diorama" in Three.js using free low-poly models, with all real work (chat, documents, agent console) in normal React UI. PixiJS is the fallback if test phones cannot hold frame rate.

### Cited Findings

**Bundle size [Measured].** Minimal tree-shaken scene per library, esbuild 0.28.2, minified, initially loaded files only, npm versions of 29 Dec 2026.

| Library | Version | gzip | Notes |
|---|---|---|---|
| React + SVG/DOM only | 19.3.1 | 67 KB | already in the Next.js app |
| KAPLAY | 3001.0.19 | 68 KB | small 2D game library |
| Three.js + GLTF loader | 0.188.0 | 155 KB | |
| PixiJS | 8.24.0 | 182 KB | renderer only |
| Babylon.js core (box scene) | 9.40.0 | 317 KB | full engine; no model loader included |
| React Three Fiber + drei | 9.8.2 / 10.7.9 | 336 KB | *includes* React's 67 KB, so about 270 KB extra |
| Phaser | 4.3.0 | 419 KB | full 2D engine |
| PlayCanvas engine | 2.25.0 | 535 KB | npm build shook poorly; Poki lists 300 KB for an empty project |

**Performance and load targets**
- PlayCanvas docs suggest roughly 100-200 draw calls as a target for low-end mobile. [Search summary] — [PlayCanvas guidelines](https://developer.playcanvas.com/user-manual/optimization/guidelines/)
- Fill rate can be the real limit rather than draw calls. — [three.js forum](https://discourse.threejs.org/t/performance-issue-due-to-fill-rate/9019). A device pixel ratio of 3 means rendering nine times the logical pixels. — [Juejin article](https://juejin.cn/post/7721655856929292297)
- Poki asks for an initial download under 8 MB, its engine guide says no more than 5 MB initial, and players tend to leave after 10 seconds of loading. [Search summary] — [Poki requirements](https://sdk.poki.com/new-requirements.html), [engine guide](https://developers.poki.com/guide/web-engine), [requirements](https://developers.poki.com/guide/requirements-quality)

**What successful web games use**
- Unity powers 56 of the top 100 web games by play time in Playhop's 2024 data; Defold, Phaser and plain JavaScript had the best load-time efficiency. [Search summary] — [PocketGamer.biz](https://www.pocketgamer.biz/unity-dominates-web-games-but-performance-optimised-engines-have-key-advantages-according-to-a-new-study). An unoptimised empty Unity web project is about 11 MB. — [Poki engine guide](https://developers.poki.com/guide/web-engine)
- For LLM character worlds specifically, AI Town uses PixiJS with 16×16 pixel tiles. [Read] — [AI Town README](https://raw.githubusercontent.com/a16z-infra/ai-town/main/README.md)

**Free assets usable commercially**
- Kenney: support page says all game assets on its asset pages are CC0, commercial use allowed, no attribution required. [Search summary] — [Kenney support](https://kenney.nl/support)
- KayKit: CC0, "free to use in personal, educational and commercial projects". [Read for the Adventurers pack] — [licence file](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/LICENSE.txt). Furniture and restaurant packs also exist; check each licence. — [KayKit on itch.io](https://kaylousberg.itch.io)
- Quaternius: **not all CC0**. Each kit is either CC0 or the QAL licence, which forbids direct resale; both allow commercial use without attribution. [Search summary] — [Quaternius FAQ](https://quaternius.com/faq.html)
- Asset weight [Measured on KayKit's `Mage.glb`]: 3.6 MB raw. Keeping only the few animations needed and applying meshopt compression gave 1.4 MB, or 0.39 MB when gzipped. Raw packs are therefore too heavy for phones, and trimming is a required pipeline step. — [source file](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/addons/kaykit_character_pack_adventures/Characters/gltf/Mage.glb)

### Inferences
Effort ratings are judgement for one web developer who already knows React.

| Option | Game feel | Cheap-phone risk | Solo effort | Verdict |
|---|---|---|---|---|
| DOM/SVG only | Low to medium | Very low | Low | Use for all work surfaces and as the no-WebGL fallback |
| PixiJS isometric sprites | Medium to high | Low | High on art: every character needs each direction × animation drawn or pre-rendered | Fallback engine |
| Phaser | Medium to high | Low | Medium | Built for physics, tilemaps and arcade input; little of that is needed here, and it sits awkwardly beside React |
| **Three.js / R3F, fixed orthographic camera** | High | Medium, manageable | Medium: rigged CC0 characters share one style, and new rooms are arrangements of the same props | **Recommended** |
| Babylon.js / PlayCanvas | High | Medium | Medium to high | Capable, but larger and less React-friendly |
| Unity web | High | High | High | Rejected on download size |
| Free-roam 3D | High | High | Very high | Rejected: walking around adds no skill value |

- Budget to hold: initial route under 1.5 MB and world under 3 MB; fewer than 100 draw calls; pixel ratio capped at 1.5; no real-time shadows or post-processing; baked or flat lighting; render on demand rather than at a constant 60 fps; one shared texture atlas; at most 5-6 animated characters on screen.
- Because the world is only a view of the Durable Object's state, the renderer can be swapped later without touching missions, characters or grading. Test one room on a real low-cost Android phone before committing.
- To avoid an "assembled from free packs" look, recolour every asset to one brand palette and invest design time in the UI layer, where users spend most of the session.
- KayKit Adventurers are fantasy characters. An office or modern-work cast needs other packs or re-texturing.

### Gaps
- No trustworthy PixiJS vs Phaser vs Three.js benchmark on low-end phones was found, and none was run here.
- Specific CC0 packs of modern office workers were not verified.

## 5. Model prices in late 2026 and the cost of one 20-minute session

### Takeaway
A 20-minute session with 4 characters, 2 working agents and a graded deliverable costs about **$0.05** on the cheapest capable models, **$0.22** with a stronger judge, and **$0.57** with stronger agents too; allow 2.5× for heavy users. The project's current default, Llama 3.3 70B on Workers AI, would cost about seven times more than Claude Haiku 5.5 or GPT-6 Luna for the same session.

### Cited Findings

Prices in USD per million tokens.

| Model | Input | Cached input | Output | Source and confidence |
|---|---|---|---|---|
| Claude Haiku 5.5 (prompts up to 100K) | 0.10 (write 0.125) | 0.01 | 0.50 | [Read] [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) |
| Claude Sonnet 5.6 | 2.00 (write 2.50) | 0.10 | 10.00 | [Read] same page |
| Claude Opus 5.6 | 4.00 (write 5.00) | 0.20 | 20.00 | [Read] same page |
| Claude Fable 5.2 | 8.00 (write 10.00) | 0.20 | 40.00 | [Read] same page |
| GPT-6 Luna | 0.10 | 0.01 | 0.50 | [Search summary] [benchlm](https://benchlm.ai/openai/api-pricing), [Morph](https://www.morphllm.com/openai-api-pricing) |
| GPT-6.1 Terra | 1.00 | 0.05 | 5.00 | [Search summary] same |
| GPT-6.2 Sol | 2.00 | 0.10 | 10.00 | [Search summary] same |
| GPT-6.3 Astra | 8.00 | 0.40 | 40.00 | [Search summary] same |
| Gemini 3.5 Flash-Lite | 0.30 | 0.03 | 2.50 | [Search summary] [CloudZero](https://www.cloudzero.com/blog/gemini-pricing/) |
| Gemini 3.8 Flash to 31 Dec 2026 | 0.75 | not confirmed | 3.75 | [Search summary] [Google Cloud](https://cloud.google.com/model-garden/pricing) |
| Gemini 3.8 Flash from 1 Jan 2027 | **1.50** | not confirmed | **7.50** | same; the price doubles in three days |
| Gemini 3.1 Pro Preview (up to 200K) | 2.00 | not confirmed | 12.00 | [Search summary] [CloudZero](https://www.cloudzero.com/blog/gemini-pricing/) |
| DeepSeek V4.1 Flash, off-peak / peak | 0.15 / 0.30 | 0.003 / 0.006 | 0.60 / 1.20 | [Search summary] [costgoat](https://costgoat.com/pricing/deepseek-api), [Maximem](https://www.maximem.ai/blog/deepseek-api-pricing-2026) |
| DeepSeek V4 Pro, off-peak / peak | 0.66 / 1.32 | 0.022 / 0.044 | 1.98 / 3.96 | [Search summary] same |
| GLM-5.3 | 1.40 | 0.26 | 4.40 | [Search summary] [VentureBeat](https://venturebeat.com/technology/glm-5-3-hits-the-api-at-1-4-4-4-per-million-tokens); matches Workers AI |
| GLM-5.3-Flash | 0.15 | 0.03 | 0.50 | [Search summary] [Apidog](https://apidog.com/blog/glm-5-3-flash-pricing/); matches Workers AI |

Cloudflare Workers AI [Read] — [Workers AI pricing](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/workers-ai/platform/pricing.mdx). $0.011 per 1,000 Neurons; 10,000 Neurons a day free (worth $0.11).

| Workers AI model | Input | Cached | Output |
|---|---|---|---|
| gemma-4-26b-a4b-it (project's fallback model) | 0.100 | none listed | 0.300 |
| glm-4.7-flash | 0.060 | none listed | 0.400 |
| glm-5.3-flash | 0.150 | 0.030 | 0.500 |
| deepseek-v4.1-flash | 0.300 | 0.006 | 1.200 |
| gpt-oss-120b | 0.350 | none listed | 0.750 |
| llama-3.3-70b-instruct-fp8-fast (project's **current default**) | 0.293 | none listed | **2.253** |
| glm-5.3 | 1.400 | 0.260 | 4.400 |

- Speech on Workers AI: Deepgram Aura-1 $0.015 per 1,000 characters; MeloTTS $0.0002 per audio minute; Whisper $0.0005 per audio minute. [Read] — same page
- The project's models are set in `/home/user/SkillSet.ai/wrangler.jsonc` as `AI_TEXT_MODEL` (Llama 3.3 70B) and `AI_FALLBACK_MODEL` (Gemma 4 26B). [Read, local file]

### Inferences

**Token assumptions (estimates, not measurements).** 20 minutes, 40 player messages (10 per character), 2 agents doing 2 tasks each at 8 tool steps per task, one deliverable of about 3,000 tokens graded on 6 criteria in 2 passes. Output includes hidden thinking tokens, which are billed. "Cached" assumes stable prompt prefixes.

| Step | Calls | Cached in / call | Fresh in / call | Out / call | Total in | Total out |
|---|---|---|---|---|---|---|
| Character replies | 40 | 2,700 | 800 | 300 | 140,000 | 12,000 |
| Referee (intent, fact gate) | 40 | 1,000 | 500 | 100 | 60,000 | 4,000 |
| Director events | 6 | 2,000 | 2,000 | 400 | 24,000 | 2,400 |
| Working agents | 2×2×8 = 32 | 10,200 | 1,800 | 600 | 384,000 | 19,200 |
| Judge | 6×2 = 12 | 9,000 | 1,000 | 1,000 | 120,000 | 12,000 |
| Debrief | 1 | 10,000 | 2,000 | 1,500 | 12,000 | 1,500 |
| **Total** | **131** | | | | **740,000** (604,400 cached, 135,600 fresh) | **51,100** |

**Worked example, all Haiku 5.5** (fresh input charged at the cache-write rate, which slightly overstates cost):
- 135,600 × $0.125/M = $0.0170
- 604,400 × $0.01/M = $0.0060
- 51,100 × $0.50/M = $0.0256
- **Total = $0.0485** (about $0.10 with no caching at all)

**Same session, one model for everything**

| Model | With caching | No caching |
|---|---|---|
| GPT-6 Luna | $0.045 | $0.10 |
| Claude Haiku 5.5 | $0.049 | $0.10 |
| DeepSeek V4.1 Flash, off-peak / peak | $0.053 / $0.106 | $0.14 / $0.28 |
| GLM-5.3-Flash | $0.064 | $0.14 |
| Workers AI Gemma 4 26B | $0.089 | $0.089 |
| Gemini 3.5 Flash-Lite | $0.19 | $0.35 |
| Workers AI gpt-oss-120b | $0.30 | $0.30 |
| **Workers AI Llama 3.3 70B (current default)** | **$0.33** | $0.33 |
| GPT-6.1 Terra | $0.42 | $1.00 |
| GLM-5.3 | $0.57 | $1.26 |
| GPT-6.2 Sol | $0.84 | $1.99 |
| Claude Sonnet 5.6 | $0.91 | $1.99 |
| Claude Opus 5.6 | $1.82 | $3.98 |

**Mixed set-ups**

| Tier | Characters, referee, director | Agents | Judge, debrief | Expected | Heavy user (2.5×) |
|---|---|---|---|---|---|
| Budget | $0.019 Haiku 5.5 | $0.020 Haiku 5.5 | $0.010 Haiku 5.5 | **$0.05** | $0.12 |
| **Balanced (recommended start)** | $0.019 Haiku 5.5 | $0.020 Haiku 5.5 | $0.182 Sonnet 5.6 | **$0.22** | $0.55 |
| Quality | $0.019 Haiku 5.5 | $0.369 Sonnet 5.6 | $0.182 Sonnet 5.6 | **$0.57** | $1.42 |
| Premium | $0.271 mostly Sonnet 5.6 | $0.369 Sonnet 5.6 | $0.364 Opus 5.6 | **$1.00** | $2.51 |

**Other costs per session**
- Durable Object awake for 20 minutes: 1,200 s × 0.128 GB × $12.50/M = $0.002, less with hibernation.
- Container if used: $0.002-0.008 (section 2).
- Voice for all 40 replies (250 characters each): Aura-1 = 10,000 characters × $0.015/1,000 = **$0.15**, more than all the Haiku text; MeloTTS about 8 minutes = $0.002 at lower quality. Ship text first and make voice a paid extra.

**What this means for pricing**
- At $0.22 a session, 20 sessions a month cost $4.40, too much of a $10 plan and workable on $19. At $0.05, 20 sessions cost $1.
- The judge and debrief are about 80% of the balanced cost ($0.182 of $0.221). Moving yes/no checks into code, using one Sonnet pass over all criteria, and escalating only borderline cases should bring the session to roughly $0.10. Not modelled in detail.
- Free tier: the 10,000 daily free Neurons cover about one Gemma session a day ($0.11 ÷ $0.089), so it is not a free-tier strategy.
- Cheap first change to the existing app: move off Llama 3.3 70B. On Workers AI alone, Gemma 4 26B or GLM-5.3-Flash cuts cost by about 70-80%.
- Set hard caps: tokens per session, sessions per day per user, and a daily site-wide spend limit (the repo already has `CLASSES_PER_DAY_*` caps that can be reused).
- Keep a thin model router with a per-role setting (character, referee, agent, judge). Prices moved a lot during 2026, and Gemini 3.8 Flash doubles on 1 January 2027.

### Gaps
- Official OpenAI, Google AI, DeepSeek and Z.ai pricing pages could not be opened; those rows need checking.
- Token counts are estimates. Log real usage from about 20 pilot sessions and replace the table. The largest uncertainties are agent loop length and hidden thinking tokens.
- Whether Haiku-class models play characters and direct agents *well enough* was not tested; this is the main quality risk in the budget and balanced tiers.
- Tokenisers differ: Anthropic says its newer tokeniser produces about 30% more tokens for the same text ([source](https://platform.claude.com/docs/en/about-claude/pricing)), so equal-token comparisons slightly flatter Claude.
