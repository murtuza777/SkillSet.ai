# Teach people to manage AI workers

**Build a game in which the player is the manager and the AI agents are the staff.** The player briefs agents, catches their mistakes, makes the call and lives with the result. Start with Indian final-year students and recent graduates who want a first office job, and start with one field: marketing and growth analysis. The problem you describe is real, but it is narrower than "education teaches only theory". Many graduates have knowledge and no experience of using it, and the junior jobs where they used to gain that experience are getting harder to find in AI-exposed work. The gap in the market is also real but thin: one company, Anthropos, already scores people on directing AI agents, though only for technical staff and mainly for employers. One 20-minute session should cost about $0.12 to $0.17 with a lean design. The design first proposed was priced at $0.22, but rechecks at $0.25 to $0.35. The largest unknown is whether skill learned this way carries over to a real job. Nobody has tested that, so your first pilot should.

**How to read the evidence.** A dagger (†) means the figure came from a search-engine summary and nobody opened the page. That covers almost all the market, labour and learning research here. No dagger means the source page or file was opened, which applies mainly to the Anthropic and Cloudflare prices. Check any † figure before you put it in a pitch.

| Choice | Recommendation | Strongest alternative | Switch if |
|---|---|---|---|
| First audience | Indian final-year students and graduates aged about 20-25 seeking a first office job | Early-career office workers worldwide | You cannot reach Indian colleges, or none will pay for a pilot |
| First field | Marketing and growth analysis, with number-heavy tasks | Customer-support operations | Pilot employers do not value the work samples |
| Core loop | Brief, plan, delegate, inspect, decide, consequence, debrief, retry | None: the evidence points here | Unaided test scores do not improve |
| Look | Fixed-camera miniature office (2.5D), with all work in clean 2D panels | Fully 2D | A cheap Android phone cannot run it smoothly |
| Business model | Colleges pay per student; students get a free first mission and can buy a pass | $10-a-month global subscription | Three colleges refuse a paid pilot |

## The problem is missing experience, not too much theory

**The claim about every country does not hold, so drop it from your pitch.** In the US, just over 20% of surveyed employers call graduates very well prepared and more than 70% say somewhat well prepared ([NACE, 185 respondents†](https://naceweb.org/career-readiness/trends-and-predictions/employers-say-new-grads-are-largely-prepared-for-work-with-room-to-improve)). Degree holders across OECD countries still earn 54% more on average ([OECD 2026†](https://www.oecd.org/en/publications/education-at-a-glance-2026_b4968bbc-en/full-report/what-are-the-earnings-advantages-to-education_61f6b960.html)). In one Indian vendor's employability test, the most practical streams scored lowest: 45.95% for industrial trade institutes and 32.92% for polytechnics, though sources conflict on those two numbers ([Careers360†](https://news.careers360.com/india-skills-report-2026-cs-computer-science-it-engineer-top-jobs-mba-employment-decline-ai-ml-bfsi-fmcg-pharma-women-hiring)). Theory also matters more in AI work, because you cannot catch a mistake in a subject you do not understand.

**What does hold up is the lack of experience.** Kenyan employers describe strong foundations but weak practical experience, and graduates there wait an average of 11.6 months for a first job ([Nation†](https://nation.africa/kenya/news/education/report-why-kenyan-graduates-struggle-to-find-employment-11143182)). In South Africa, young people name lack of work experience as the top barrier to work, at 35% ([Afrobarometer†](https://www.afrobarometer.org/wp-content/uploads/2025/10/AD1068-South-Africa-youth-see-government-as-failing-on-job-creation-Afrobarometer-31oct25.pdf)).

**The first rung is weakening in work that AI can do.** US workers aged 22-25 in highly AI-exposed jobs are about 19% below where employment would be if it had tracked less-exposed peers ([Stanford, August 2026†](https://digitaleconomy.stanford.edu/news/canariesaug26/)). In South Asia, listings for the most exposed white-collar jobs fell about 20% after ChatGPT's release ([World Bank†](https://thedocs.worldbank.org/en/doc/e59d0c80ed5c4a928630c9d2295ea0ad-0360012025/original/SADU25b-Full-Version-10-3-2025.pdf)). The cause is disputed. Danish records to the end of 2024 show no effect on pay or hours ([NBER†](https://www.nber.org/papers/w33777)), and the Stanford authors say they cannot yet settle the question. Say "AI is a likely contributor", never "AI is destroying graduate jobs".

**The pain is sharpest for young Indian graduates.** Close to 40% of graduates aged 15-25 are unemployed ([State of Working India 2026, via The Wire†](https://thewire.in/labour/nearly-40-of-indian-graduates-under-the-age-of-25-are-unemployed-azim-premji-report)). Among young men who graduate and become unemployed, about half find some work within a year, but only 7% get permanent salaried work ([Careers360†](https://news.careers360.com/unemployment-rate-40-pc-graduate-no-jobs-salary-employment-state-of-working-india-2026-report-mbbs-btech-fees-women-education-iti/amp)). There is a hard limit to what you can promise them. The rate has sat at roughly 35-40% for over four decades ([The News Minute†](https://www.thenewsminute.com/news/40-of-graduates-unemployed-in-india-future-cohorts-face-same-crisis-azim-premji-report)), which points to too few good jobs. Training can change who gets hired without creating more jobs.

| Learner | Pain | Main doubt |
|---|---|---|
| Indian graduates, about 20-25, seeking office work | Highest | Too few jobs; weak ability to pay |
| US-style graduates, 22-25, in AI-exposed fields | High and growing | Many still find other work |
| African graduates seeking first work | High | Job scarcity dominates; less AI exposure |
| Early-career people already in work | Moderate | Less urgent, but better able to pay |

The ranking is a judgment built on the figures above, not a finding from any one study. A pitch that survives scrutiny is: "Many graduates leave with knowledge but no experience using it and no proof they can. We give them realistic work to practise on, with AI, and show what they can do."

## Teach people to catch AI's mistakes first

**The scarce skill is judging AI output, not prompting.** In a survey of 20,000 knowledge workers, AI users ranked quality control of AI output as the human skill gaining most importance, at 50% ([Microsoft, a vendor†](https://microsoft.com/en-us/worklab/work-trend-index/agents-human-agency-and-the-opportunity-for-every-organization)). People are bad at it when it matters: when AI produced something that looked finished, users were 5.2 percentage points less likely to notice missing context ([Anthropic, a vendor†](https://academy.claude.com/tutorials/the-ai-fluency-index)).

**Leaning on AI while learning can leave people weaker.** Developers who learned a new library with AI scored 50% on a later quiz, against 67% for those without it, in a randomised trial of 52 mostly junior engineers ([Anthropic](https://www.anthropic.com/research/AI-assistance-coding-skills)). Turkish school students given a plain chatbot did 17% worse on a later exam without it, while a version with safeguards largely removed the harm ([PNAS 2025†](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)). A product that lets the AI do the thinking could make its users worse while making them feel better.

Teach these five things, in this order. The order is a synthesis of the evidence, not a published curriculum.

| Skill | How a mission tests it |
|---|---|
| 1. Check AI output and find errors | An agent hands over confident work with a real flaw |
| 2. Frame an unclear problem | The client's request is vague; the player defines what "good" means |
| 3. Decide what to delegate, and brief it well | A poor brief produces visibly poor work |
| 4. Defend a decision | A sceptical manager asks why |
| 5. Do key parts unaided | A short task with every AI tool switched off |

**The output should be proof of work, not a certificate.** When researchers sent real UK job applications, listing AI qualifications made no significant difference to interview callbacks ([Firpo and colleagues†](https://econpapers.repec.org/RePEc:rco:dpaper:552)). Recruiters in a survey said the opposite: AI skills raised their stated chance of interviewing someone by 8-15 points ([Stephany and colleagues†](https://arxiv.org/pdf/2601.13286)). Trust the test of real behaviour over the survey. Give each player a record of the errors they caught, the decisions they made and the work they delivered. Whether employers will value that record is untested. Do not promise the 62% pay premium quoted for AI skills ([PwC, a vendor†](https://www.pwc.com/gx/en/news-room/press-releases/2026/pwc-2026-ai-jobs-barometer.html)), because it compares job ads across a whole sector, not the same job with and without AI skills.

### One field done well beats "any field"

**"Any field" is a weak headline because rivals already say it.** Anthropos drafts a simulation from a job description in minutes ([Anthropos, vendor claim†](https://anthropos.work/studio/)). It is also unsafe for quality: checking AI's work takes subject knowledge, so each field needs an expert to write and check its missions. Keep "any field" as the long-term architecture and launch with one.

No source ranked fields for this purpose. The table below is my judgment.

| Field | Can code check the answer? | Main obstacle | Verdict |
|---|---|---|---|
| Marketing and growth analysis | Yes: budgets, conversions and dates must add up | Creative quality is harder to grade | **Start here** |
| Customer-support operations | Partly: policy followed, issue resolved | Exposed to automation; [Cresta already simulates customers†](https://www.prnewswire.com/news-releases/cresta-launches-training-simulator-using-ai-agents-to-provide-dynamic-training-to-human-agents-302821292.html) | Second |
| Finance and accounts | Yes: numbers reconcile | Local rules; needs more prior knowledge | Third |
| Software | Yes: tests pass | Anthropos and CodeCrafters are already there; needs code sandboxes | Avoid first |
| Design | Rarely | Taste is hard to score fairly | Later |

One demand signal supports a non-technical start: over half of 2024 job ads asking for AI skills were outside IT and computer science ([Lightcast, a vendor†](https://lightcast.io/resources/blog/beyond-the-buzz-press-release-2025-07-23)). For trades, care, cooking, surgery and lab work, software can train planning and decisions but not the hand skill, so say that openly.

## A good simulation makes players decide, fail, explain and retry

**Simulation is one of the better-supported ways to teach.** A review of 145 studies found an average effect of 0.85 on complex skills, where 0.8 counts as large ([Chernikova and colleagues†](https://portal.fis.tum.de/en/publications/simulation-based-learning-in-higher-education-a-meta-analysis/)). Educational games in general managed 0.33 ([Clark and colleagues†](https://doi.org/10.3102/0034654315582065)). Those studies cover fields such as medicine and teaching and predate generative AI, so the honest claim is "medium to large when well designed". The difference comes from the design around the simulation. Debriefs improve performance by about 25% compared with none ([Tannenbaum and Cerasoli†](https://pubmed.ncbi.nlm.nih.gov/23516804/)), and training that treats errors as useful has its largest effect, 0.80, on new kinds of problem ([Keith and Frese†](https://www.humanw.tu-darmstadt.de/media/orgpsy/preversioneffectivenessoferrormanagement.pdf)).

### The recommended loop has eight steps

| Step | What the player does | Why it is there |
|---|---|---|
| Brief | Reads a messy request from a client | Realistic decisions matter more than realistic graphics |
| Plan | Writes the plan and the pass/fail criteria before any agent runs | Keeps the thinking with the player |
| Delegate | Assigns work to two agents | The skill being taught |
| Inspect | Checks the output against the source data | The scarcest skill |
| Decide | Approves, sends back or fixes | Nothing is sent without approval |
| Consequence | The client accepts, or the error goes public | Replaces points and badges as the reward |
| Debrief | Explains what happened and why; cannot be skipped | Best-supported single ingredient |
| Retry | Plays a harder variant, then a short AI-off task days later | Separates the player's skill from the AI's |

**A first mission could look like this.** It is Monday, and a small clothing brand asks why its festive campaign "didn't work". The analyst agent reports that sales fell 14%. The conclusion is wrong, because it compares a six-day week with a seven-day one. The copywriter agent has already drafted a client email around it. If the player approves, the client cuts a campaign that was working. The debrief shows the moment the error was visible, and the next mission hides a different kind of error. This example is an illustration, not a tested design.

**Four design rules follow from the evidence.** First, keep the coach separate from the worker agents: the coach asks and hints but never answers. Second, never ship a role-play without specific feedback. In a study of 94 novice counsellors, practice with AI patients and no feedback lowered empathy ([Louie and colleagues†](https://arxiv.org/abs/2505.02428)). Third, remove the global leaderboard that the current README still lists, since a 16-week class with badges and a leaderboard saw motivation fall ([Hanus and Fox, 71 students†](https://www.doi.org/10.1016/j.compedu.2014.08.019)). Fourth, add time pressure only after players are accurate. Planting agent errors is the most promising idea in the product and also the least proven. Researchers have proposed it but not tested it ([arXiv 2409.14055†](https://arxiv.org/html/2409.14055v5)).

### A miniature office gives game feel without the cost of a 3D world

Realistic visuals are not what makes skills carry over ([JMIR review article†](https://mededu.jmir.org/2026/1/e84684)). In one study of 52 people, the same science simulation in a headset raised the sense of presence and reduced learning compared with a desktop screen ([Makransky and colleagues†](https://imotions.com/blog/adding-immersive-virtual-reality-to-a-science-lab-simulation-causes-more-presence-but-less-learning)). No study directly compared 2D with ordinary on-screen 3D for office skills, so this choice rests on game feel, cost and phones.

| Option | Game feel | Risk on cheap phones | Solo effort | Verdict |
|---|---|---|---|---|
| 2D panels only | Low to medium | Very low | Low | Build the first mission this way |
| 2D isometric sprites | Medium to high | Low | High: art for every direction and action | Fallback |
| **Fixed-camera miniature 3D office (2.5D)** | High | Medium | Medium: free models share one style | **Launch look** |
| Free-roam 3D | High | High | Very high | Reject: walking adds no skill |

The office is the stage: characters walk over, an agent's desk shows its status, a room reacts when a decision goes wrong. All real work (documents, chat, the agent console) sits in crisp 2D panels where text is readable. When you compare UI mock-ups, judge the inspect screen and the debrief first, because players will spend their time there. Free character packs exist, but the pack we opened is fantasy-themed ([KayKit licence](https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/LICENSE.txt)), and we did not confirm a free pack of modern office workers.

## The gap is thin, and colleges look like better payers than students

**In nearly every rival "AI role-play", the AI plays the customer and the learner talks to it.** In yours, the learner manages the AI. That is your clearest difference.

| Rival | What the learner does | Price | What it leaves open |
|---|---|---|---|
| Anthropos (closest) | 15-60 minute job scenarios; "AI Labs" score how you direct a coding agent | [$699 per user a year†](https://anthropos.work/faq-hub/pricing-and-procurement/); [individuals $49 a year†](https://anthropos.work/blog/introducing-anthropos-premium-new-plan-to-invest-in-your-career/) | Agent-directing for non-technical people; a game |
| Forage | Short self-paced tasks written with employers | Free to learners† | Depth, by [one reviewer's account†](https://www.glassdoor.ca/Reviews/Employee-Review-Forage-E4373038-RVW104422699.htm), and feedback on the learner's own work |
| TryHackMe | Hands-on cyber labs | [About $126 a year†](https://hackerdna.com/blog/tryhackme-pricing) | Every other field |
| Coursera and Udemy | Video courses with added role-play | [Teams $30 a user a month†](https://business.udemy.com/?p=99918) | Practice as the main event |
| Business schools | One-off cohort simulations | Inside tuition | Everyone not on an MBA |

**Anthropos is the company to watch.** Its site says non-technical staff take a role-play simulation while technical staff take the agent lab ([Anthropos, vendor claim†](https://anthropos.work/ai-readiness/)). That distinction is your opening, and the company could close it. Coursera plans an AI-native platform for verified skills for enterprise customers in the first half of 2027 ([Coursera filing†](https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000068/cour-20260930xexx991.htm)). IESE has already shown the format can work in teaching: all 371 first-year MBA students directed and verified AI-generated work in a staged challenge in September 2026 ([IESE†](https://www.iese.edu/stories/large-scale-simulation-mba-ai-managers/)). Several searches found no consumer game of this kind for non-technical work. The nearest was a Steam listing where players connect their own AI to run a company, which appears to test the AI more than the person ([Steam†](https://store.steampowered.com/app/5653670)). Failing to find a rival suggests a thin market. It does not prove an empty one.

### Selling only to Indian students is a hard way to earn

**The people with the most pain have the least to spend.** About 1.4% of downloads in India and Southeast Asia turn into payers by day 35, against 2.6% in North America ([RevenueCat†](https://www.revenuecat.com/state-of-subscription-apps-2026/)). WebVeda, a large Indian course brand, charges ₹1,999 a year ([BuzzInContent†](https://www.buzzincontent.com/influencer-marketing/creator-ankur-warikoo-changes-webveda-to-subscription-based-platform-11846364)). At those rates 10,000 sign-ups give about 140 payers and ₹2.8 lakh, roughly $2,900 at ₹95.89 to the dollar, the latest rate found ([September 2026†](https://www.deccanherald.com/business/rupee-closes-unchanged-at-9589-against-us-dollar-4150798)). Only 24% of annual education-app plans renew the first time ([RevenueCat†](https://www.revenuecat.com/blog/growth/average-subscription-renewal-rates-by-app-category)).

**Colleges already buy employability.** The University of Mumbai signed an agreement to make an AI-powered job-skills test compulsory for its 8 lakh (800,000) students, though no price was reported ([Careers360†](https://news.careers360.com/mumbai-university-mu-ai-jobs-skill-test-must-ug-pg-courses-plat-edtech-training-placement-exam-assessment-nep-ugc-naac-higher-ed)). One training vendor lists ₹500-800 per student a year for cloud labs and ₹2,000-3,000 per student for a finishing school ([Sudaksha, vendor price list†](https://sudaksha.com/institutions)). Students also pay about ₹1,298 per sitting for the AMCAT job test ([FACE Prep†](https://faceprep.in/article/amcat-registration-and-exam-dates-2026/)). These prices are thin evidence, but they point the same way.

**So test ₹1,000 per student with colleges.** That price is my proposal, not a finding. One college with 280 students would match the revenue from 10,000 free sign-ups. Offer students a free first mission, then a one-off placement-season pass, which fits a job search better than a subscription most people will not renew. Outside India, about $10 a month matches the median education-app price of $9.99 ([RevenueCat†](https://www.revenuecat.com/state-of-subscription-apps-2026-education/)). Leave large companies for later, when you have results to show. Colleges have their own risk: they may buy slowly, and we found no data on how long they take.

## Let code run the world, and plan on 12 to 17 cents a session

**The AI should play the parts, never keep the score.** Free-running AI worlds get expensive ([arXiv 2402.02053†](https://arxiv.org/html/2402.02053v1)), and one agent's error can spread to the group ([Project Sid†](https://arxiv.org/html/2411.00114v1)). The pattern that holds up keeps the facts, rules and consequences in ordinary code, while the AI voices characters and suggests changes that code accepts or rejects. Secrets need the same treatment. Even when told never to reveal a secret, a game character gave it up to 3 of 30 trick prompts ([arXiv 2508.19288†](https://arxiv.org/html/2508.19288v1)). The model should not see a hidden fact until the player has earned it.

**Your existing Cloudflare stack fits this.** Give each play session one Durable Object, which is a small server that remembers the session, and store missions and finished runs in the D1 database. Write each mission as a data file with roles, hidden truth, planted errors and scoring rules, so a new field means new content rather than new code. Agents need no code sandbox for marketing work: they can use narrow tools such as "read document" and "query table" on mission data, which also means nothing real can be harmed.

**Let code grade first and AI second.** Whether the player found the planted error or approved a bad action is a yes/no fact in the log. Use AI only for a few narrow criteria, and require a quote from the player's work for each score. Agreement between AI graders and people ranges from 0.30 to 0.80 across 65 essay studies ([Li and colleagues†](https://arxiv.org/abs/2512.14561)), against a usual bar of 0.70 ([AIME-Con†](https://aclanthology.org/2026.aimecon-main.31.pdf)). Call results "practice feedback" until two people have scored about 50 real submissions and the AI matches them.

### The recheck raised the recommended design to $0.25-$0.35

**The original arithmetic was correct, but some costs were missing.** I recalculated every total and compared the Claude and Cloudflare prices with their live pages ([Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [Cloudflare Workers AI](https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/docs/workers-ai/platform/pricing.mdx)). They match. The session assumed is 20 minutes, 40 player messages, four characters, two agents and one graded deliverable. That makes 131 AI calls, about 740,000 tokens in and 51,100 out. Those token counts are estimates that nobody has measured.

| Set-up | Original figure | Rechecked | 20 sessions a month |
|---|---|---|---|
| Cheapest: Claude Haiku 5.5 for everything | $0.05 | $0.05-0.07 | $1.10-1.40 |
| **Lean: Haiku, plus one Sonnet 5.6 grading pass** | "roughly $0.10", not modelled | **$0.12-0.17** | $2.40-3.40 |
| Original recommendation: Haiku, plus 12 Sonnet grading calls | $0.22 | $0.25-0.35 | $5.00-7.00 |
| Sonnet agents as well | $0.57 | $0.63-0.85 | $13-17 |
| Mostly Sonnet, with Opus 5.6 grading | $1.00 | $1.12-1.51 | $22-30 |
| The app's current model, Llama 3.3 70B | $0.33 | $0.33 | $6.60 |

| What did not add up | Effect |
|---|---|
| Repeated text was billed at the discounted "cached" rate from the first call. The first use costs more than normal. The notes said their method slightly overstated cost; for Sonnet grading it understates it. | Adds $0.03-0.05 to the $0.22 design |
| Grading calls sent all at once get no discount, because the cache is ready only after the first reply starts ([Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) | Pushes $0.22 to about $0.51. Send one call first, then the rest |
| Newer Claude models count about 30% more tokens for the same text. The notes mentioned this but did not price it. | Sets the top of each Claude range |
| The notes say the grader should come from a different model family, then pair Haiku with Sonnet, which are both Claude | GPT-6.2 Sol would cost about the same ($0.175 against $0.182 for grading), but its price is from third-party sites† |
| Voice was priced at 250 characters a reply, while the text budget allows 300 tokens, or about 1,200 characters | $0.15 a session could reach $0.72. Launch with text only |

Lean assumes one Sonnet call that reads about 11,000 tokens and writes 3,000 to 4,000, then a debrief that reuses the same text. A heavy player using 2.5 times the average would cost $0.30-0.42 on lean and $0.62-0.88 on the original design. Prices for the OpenAI, Google, DeepSeek and GLM models came from search summaries†, and a fresh search returned conflicting OpenAI figures, so check those before choosing. Sandboxes and session storage add less than a cent. The $5 monthly Cloudflare plan is extra.

**The low Indian price and the richer design do not fit together.** ₹1,999 is about $21 a year. Eight missions a month on the original design would cost $24-34 a year, more than the student pays. On lean it costs $12-16, before payment fees. Cap that plan at about four missions a month, which costs $6-8 a year. The college model is safer: ten lean missions cost about ₹115-165 per student against a ₹1,000 price.

**Change the app's default model now.** The current one costs about five to seven times as much as Haiku 5.5 for the same session. Gemma 4 26B, already your fallback, would cost about $0.09, or 73% less. GPT-6 Luna is listed at the same price as Haiku ([Morph†](https://www.morphllm.com/openai-api-pricing)), so try both. Nobody has tested whether the cheap models can play characters and do agent work well enough. Costs should keep falling: Duolingo's AI video call went from about $0.30 to under $0.01 ([Runtime Wire†](https://runtimewire.com/article/duolingo-ai-video-call-cost-open-models)). That helps your margins, and it also means AI access alone is not something you can sell.

## Six risks to test before you build much

The pass and stop marks below are my proposals. Adjust them, but set them before you see the results.

| Risk | Cheapest test | Stop or change if |
|---|---|---|
| **Skill does not transfer.** No controlled study covers people managing AI teammates in a simulated job. | Compare players with a group given the same reading; test both with AI off, one week later | Players do no better than readers |
| **Nobody pays.** Pain is proven; willingness to pay is not. | Ask five colleges for a small paid pilot before building the 3D office | None of the first five will pay |
| **A rival closes the gap.** Anthropos or Coursera extends to non-technical agent work. | Check both monthly; collect your own learning results early | They ship it with scores employers trust |
| **The AI grades unfairly.** One bad score spreads fast on campus. | Two people score 50 submissions and compare with the AI | Agreement stays under 0.70 |
| **Cheap models are not good enough.** Characters go soft, agents fail in dull ways. | Run 20 pilot sessions, logging real tokens and player ratings | Quality needs Sonnet agents, at $0.63 or more a session |
| **Employers ignore the proof.** | Show ten work records to ten hiring managers next to ordinary résumés | They would not interview on it |

**The order of work matters more than the feature list.** Write one marketing mission by hand and run it in plain 2D panels. Play it with about 20 students and log every token. Take those recordings to colleges and ask for money. Run the AI-off comparison during the first paid pilot. Build the miniature office once people replay the plain version, because scenery will not rescue a dull mission. Add a second field last.

**What we still do not know.** No source compared employers' views of graduates across countries in one survey. Anthropos's user numbers, revenue and reviews were not found, nor was the price Mumbai's vendor charges. We found almost no usable Reddit discussion, so this report cannot say what learners complain about there. Few learning studies measured results months later, and none linked a game format to getting hired. The advice to begin in India rests on scale and severity, not on proof that Indians will pay.

## Conclusion

The research moves your idea from "teach practical skills in any field" to something sharper: **practise being responsible for AI's work.** That reframing settles most of the open choices. It explains why theory still matters, why the player must work unaided at times, why the inspect screen deserves more design effort than the scenery, and why one field with checkable answers comes first.

It also shows where a small company could build something lasting. Scenario generation, role-play and AI chat are all becoming cheap. Trustworthy evidence that a person got better is not, and we found no independent proof that virtual job simulations help people get hired. If your first pilot measures unaided skill against a comparison group and publishes the result, even a modest gain would be something we found no rival offering.
