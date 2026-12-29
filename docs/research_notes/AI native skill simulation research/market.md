# Market: products that teach practical or job skills through simulation, role-play or hands-on missions

Evidence note (read first). Research date: 29 December 2026. Page fetching failed in this session (www.sec.gov and tryhackme.com did not resolve, so no further pages were tried). **Every finding below comes from web-search summaries of the linked pages. No page was opened and read in full.** Two markers are used:
- **[vendor]** = the company's own claim, not independently checked.
- **†** = the search summary gave the fact but did not say which result it came from; the link is the best-matching page in that result set. Check it before quoting.

## Who does this today, and what is the main weakness of each?

### Takeaway
The market splits into free employer-sponsored job simulations (Forage), low-priced hands-on practice in one technical field (TryHackMe, Hack The Box, CodeCrafters), mass consumer habit apps (Duolingo, Brilliant), giant course libraries adding AI role-play (Coursera and Udemy, now one company), and enterprise simulation vendors (Mursion, Strivr, Attensi, Anthropos). The closest competitor to the founder's idea is Anthropos, which was not on the original list.

### Cited Findings

**Competitor map (details and sources below the table)**

| Company | What the learner does | Who pays / price | Scale | Main weakness |
|---|---|---|---|---|
| Anthropos | 15-60 min job scenarios with AI colleagues and clients; AI Labs score how you direct a coding agent | Companies: $699/user/yr; individuals: $4.95/mo or $49/yr | About 250-300+ simulations; user numbers not found | Sold as assessment and hiring; agent-directing is for technical staff only |
| Forage (EAB) | Self-paced tasks written with a named employer | Free to learners | 10M+ enrollments [vendor] | Thin, short, weak hiring signal |
| TryHackMe | Browser-based cyber labs, guided rooms | About $10-14/mo Premium; higher MAX tier | Conflicting: 1.6M to 3M+ users | One field; billing complaints |
| Hack The Box | Harder cyber labs, certifications, team ranges | Student plan $8, rising to $10/mo; Silver about $30/mo | About 5M members [vendor] | One field; steep for beginners (inference) |
| CodeCrafters | Rebuild Redis, Git, Docker in your own editor, auto-tested | Paid membership; price not verified | Not found | Already-skilled programmers only |
| Duolingo | Short lessons; AI Video Call role-play | Freemium; US Max was $29.99/mo | 64.9M DAU, 13.1M paid | Languages first; not job skills |
| Brilliant | Interactive STEM puzzles, Koji AI tutor | About $25-30/mo or $150/yr (third-party) | Not found | Concepts, not work; billing complaints |
| Coursera + Udemy | Video courses plus AI voice role-play | Coursera Plus, Udemy Personal Plan; teams $30/user/mo | 1.6M+ paid subs; $376.7M in Q3 2026 | Shrinking on a like-for-like basis; practice is bolted on to courses |
| Mursion | Simulated conversations with avatars, coaching | Enterprise, price not public | Not found | Enterprise only |
| Strivr | VR training, now smart-glasses error detection | Enterprise (Walmart), price not public | Not found | Moving away from training simulation |
| Attensi | Gamified 3D sims and RealTalk AI conversations | Enterprise, price not public | 700+ custom sims [vendor] | Custom-built for each company |
| Section | AI courses, ProfAI coach, Use Case Coach | Legacy plans $41 and $82/mo (third-party) | 150+ enterprise clients [vendor] | Coaching on AI use, not simulation |
| Multiverse | UK apprenticeships in data and AI, done on the job | Employer / public apprenticeship funding | About £80M revenue, £63.3M loss | Low completion; heavy losses |

**Anthropos (closest competitor)**
- Job simulations put a person in a real role for 15 to 60 minutes with up to 4 AI characters (colleagues, clients, managers) [vendor] — [Anthropos job simulations](https://anthropos.work/product/job-simulations/)
- Pricing: Workforce at €599/user/year (EU) or $699/user/year (US); Hiring at €7,900, €17,450 or €39,680 per year, plus custom enterprise [vendor] — [Anthropos pricing FAQ](https://anthropos.work/faq-hub/pricing-and-procurement/)
- Individual Premium: $4.95/month or $49/year; free members get up to 3 simulation sessions a month (page date not confirmed) [vendor] — [Anthropos Premium](https://anthropos.work/blog/introducing-anthropos-premium-new-plan-to-invest-in-your-career/)
- Uses a taxonomy of 4,000+ skills across 700+ roles [vendor] — [Anthropos](https://anthropos.work/)†

**Forage**
- EAB agreed to acquire Forage in April 2024 and placed it in its Seramount talent division — [Campus Technology](https://campustechnology.com/articles/2024/04/23/eab-to-acquire-job-simulation-company-forage.aspx)
- 10M+ enrollments, 100+ employers, 300+ simulations [vendor] — [Forage](https://www.theforage.com/about)†
- Claims people who complete a simulation are 4.1 times as likely to be hired [vendor; self-selection is not ruled out] — [Forage](https://www.theforage.com/about)†. An older Forage page says "three to four times" — [Forage blog](https://theforage.com/blog/basics/virtual-work-experience)†
- An August 4, 2026 event promoted "AI-powered, employer-branded simulations" — [Seramount](https://seramount.com/?p=67223)

**TryHackMe and Hack The Box**
- TryHackMe Premium is about $14/month, or about $10/month billed annually ($126/year); third-party figures — [HackerDNA](https://hackerdna.com/blog/tryhackme-pricing)
- TryHackMe added a higher tier, MAX, in June 2026, and Premium no longer unlocks everything — [TryHackMe](https://tryhackme.com/resources/blog/introducing-tryhackme-max)
- Similarweb estimates TryHackMe revenue at $2M-$5M — [Similarweb](https://www.similarweb.com/company/tryhackme.com). This conflicts with a figure of more than $10M ARR (see Gaps).
- Hack The Box lists 5M users [vendor] — [HTB About](https://www.hackthebox.com/about-us?hsLang=en); Crunchbase lists 4M+ members and 800+ enterprise customers — [Crunchbase](https://crunchbase.com/organization/hack-the-box)
- Hack The Box bought LetsDefend (320,000 community members) in September 2025 — [Business Wire](https://www.businesswire.com/news/home/20250916659635/en)
- HTB Academy: student plan $8/month rising to $10 on October 12, 2026; Silver $30, Gold $95, Platinum $125 per month (third-party; not confirmed on HTB's site) — [HackerDNA](https://hackerdna.com/blog/hack-the-box-academy). HTB's help center lists Silver Annual at $490/year — [HTB Help](https://help.hackthebox.com/en/articles/5720974-academy-subscriptions)

**CodeCrafters**
- Learners rebuild tools such as Redis, Git and Docker in their own editor with automated tests; a free plan exists and full access is paid. Best for people who already program (source is a competitor) — [Coddy](https://coddy.tech/vs/codecrafters)

**Duolingo**
- Q3 2026: 64.9M daily active users, up 29% — [Shareholder letter](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm). About 13.1M paid subscribers, up 14% — [10-Q](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069692/duol-20260930.htm)
- Q3 2026 total bookings $316.1M (up 12%); subscription bookings $278.4M (up 16%) — [Quartr](https://quartr.com/events/duolingo-inc-duol-q3-2026_3P0xhxPR)
- Duolingo is ending its top AI tier (Max) as AI costs fall — [WPXI](https://www.wpxi.com/news/local/duolingo-ending-its-highest-paid-tier-ai-costs-plummet/UCSEQPJ7ABEKRDTZS44MWCV3UE/). The AI Video Call moves into the cheaper Super plan — [DuolingoGuides](https://duolingoguides.com/tools/duolingo-max-worth-it-calculator/)†
- Cost per AI video call fell from about $0.30 to under $0.01, which the CEO credits mainly to open models — [Runtime Wire](https://runtimewire.com/article/duolingo-ai-video-call-cost-open-models)

**Brilliant**
- $24.99/month or $149.88/year — [Subger](https://subger.com/en/service/brilliant-org); about $30/month as of August 2026 — [Headway](https://makeheadway.com/blog/brilliant-review/). Brilliant's own help page gives no fixed price — [Brilliant](https://brilliant.org/help/pricing-and-plans/how-much-does-brilliant-premium-cost/)

**Coursera and Udemy**
- The merger closed on May 11, 2026 — [Business Wire](https://www.businesswire.com/news/home/20260511605128/en/)
- Q3 2026 revenue was $376.7M; on a normalized basis it fell about 3% — [Coursera Q3 release via Finviz](https://finviz.com/news/412166/coursera-reports-third-quarter-2026-financial-results)†. More than 1.6M paid subscribers and 11,897 enterprise customers (down 4%) — [Quartr](https://quartr.com/events/coursera-inc-cour-q3-2026_3YqgVvPN)†
- Coursera launched real-time voice-to-voice role-play simulations [vendor] — [Q1 2026 shareholder letter](https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000023/cour-20260331xshareholde.htm)
- Project Helix, an "AI-native skills platform" linking learning to verified proof of skills, is due for enterprise customers in the first half of 2027 — [Q3 2026 8-K](https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000068/cour-20260930xexx991.htm)
- Udemy had 27.67K role plays across 10.88K courses as of April 1, 2026 [vendor] — [Udemy Business](https://business.udemy.com/?p=162690)

**Enterprise simulation vendors**
- Strivr has moved from VR training toward AI error detection through smart glasses; no comparable public outcome data yet — [UC Today](https://www.uctoday.com/immersive-workplace-xr-tech/strivr-frontline-intelligence-immersive-workplace-review/)
- Attensi's RealTalk is an AI conversation simulator, named to a 2026 Training Industry list — [Attensi](https://attensi.com/?p=117385). 700+ custom simulations [vendor] — [Attensi event profile](https://futurebrancheseast.wbresearch.com/sponsors/attensi)†
- Mursion bought Valor Performance (leadership coaching) to add coaching to its simulations — [Mursion](https://mursion.com/blog/mursion-expands-workforce-upskilling-platform-with-acquisition-of-valor-performance)
- Cresta launched a Training Simulator on July 9, 2026: AI plays the customer so contact-center staff can practice — [PR Newswire](https://www.prnewswire.com/news-releases/cresta-launches-training-simulator-using-ai-agents-to-provide-dynamic-training-to-human-agents-302821292.html)

**Section and Multiverse**
- Section: a free individual tier with limited coaching, plus legacy plans at $41 and $82 a month (third-party, October 2026) — [SFAI Labs](https://www.sfailabs.com/guides/sections-ai-programs-for-teams-who-they-actually-suit). 150+ enterprise clients [vendor] — [Business Wire](https://www.businesswire.com/news/home/20260121007017/en)†
- Multiverse: pre-tax loss of £63.3M on revenue just under £80M for the year to March 2025 — [FE Week](https://feweek.co.uk/purse-strings-tighten-for-multiverse-as-losses-widen/)†

### Inferences
- Products are either deep in one field (cyber, coding, languages) or broad but passive (courses). None found is broad, hands-on and game-like at a consumer price.
- Forage proves demand from students for free job simulations, not willingness to pay. Employers and universities fund it.
- Enterprise vendors rarely publish prices, which suggests sales-led deals that a small founder should not chase first.

### Gaps
- No verified price for CodeCrafters, Mursion, Strivr, Attensi, or the Udemy Personal Plan and Coursera Plus.
- TryHackMe scale is unresolved. Search summaries gave 3M+ registered users, 1.6M users and more than $10M ARR (attributed to a Forbes profile), and 500,000 active learners with about 42,000 sign-ups a month (attributed to TryHackMe's August 2026 post). None could be tied to a specific page.
- Strivr funding is reported as both $141M+ and $86.5M. Neither was confirmed.
- One guide says Duolingo Max is not discontinued; several November 2026 reports say it is being phased out. The exact end date is unverified.

## Which products let the learner direct real AI agents and judge their output? Is that space empty or crowded?

### Takeaway
It is thinly occupied, not empty. Anthropos AI Labs already scores how a person directs and checks a coding agent, and IESE has run a one-off version for MBA students. No product was found that does this for non-technical jobs, as a game, at a student price.

### Cited Findings
- **Direct competitor.** Anthropos AI Labs has the learner work with a coding agent. Automatic checks run the code, and an AI reviewer rates how the person directed and checked the agent. Only the person's own messages earn credit [vendor] — [Anthropos: What's New](https://anthropos.work/whats-new-anthropos/)†
- In Anthropos, Claude Code and Codex run inside technical simulations [vendor] — [Anthropos job simulations](https://anthropos.work/product/job-simulations/)†
- For its AI-readiness score, technical staff take an AI Lab while non-technical staff take a role-play style AI Simulation instead [vendor] — [Anthropos AI Readiness](https://anthropos.work/ai-readiness/)†
- **Academic proof of concept.** In September 2026, all 371 first-year IESE MBA students worked in teams on a staged business challenge. They had to direct and verify AI-generated work and decide whether to take final responsibility if the system made an error — [IESE](https://www.iese.edu/stories/large-scale-simulation-mba-ai-managers/)
- Arthur Lok Jack GSB (Trinidad and Tobago) ran an agentic AI business simulation in February 2026 — [ALJGSB](https://lokjackgsb.edu.tt/blog/articles-4/aljgsb-students-trailblaze-with-agentic-ai-business-simulation-6)
- **Courses and certificates, not simulations.** CertiProf offers an AI Agent Manager exam on boundaries, oversight and metrics, no coding needed — [CertiProf](https://certiprof.com/blogs/news/ai-agent-certifications-compared). Blockchain Council sells a self-paced Certified AI Agents Manager — [Blockchain Council](https://www.blockchain-council.org/certifications/certified-ai-agents-manager/). OneRange teaches delegating to agents and reviewing their work, with a 20-question test — [OneRange](https://onerange.ai/blog/how-to-train-employees-on-ai-agents)
- **For builders.** Learn Agentic Patterns launched a free practice site in March 2026 for building and testing agent designs — [Learn Agentic Patterns](https://learnagenticpatterns.com/blog/practice-ai-agents-now)
- **Reverse market (AI as the trainee).** Startups building simulated workplaces to train AI agents are well funded: Plato raised $16M — [Staffing Industry](https://www.staffingindustry.com/news/global-daily-news/firm-creating-simulated-workplaces-for-ai-agents-raises-16m); Deeptune raised $43M led by a16z — [AI for Automation](https://aiforautomation.io/news/2026-03-20-deeptune-43m-training-gyms-ai-agents-a16z)

### Inferences
- In almost all "AI role-play", the AI plays the customer or colleague and the learner talks to it. The learner is not the manager of the AI. That difference is the founder's clearest positioning.
- The strongest opening is non-technical work (marketing, operations, finance, support, research), where a learner briefs real agents, catches planted or natural mistakes, and is scored on direction and judgment.
- The window may be short. Anthropos could extend AI Labs beyond code, and Coursera's Helix targets verified proof of skill in the first half of 2027.
- Anthropos's rule that only the person's own messages count is a sound scoring principle to match or beat.
- Business schools running this for full cohorts suggests a university channel as well as a consumer one.

### Gaps
- Four differently worded searches found no consumer game of this kind. That is evidence of a thin market, not proof that none exists. Small or recent launches may be missed.
- Anthropos traction (users, revenue, retention) and independent reviews were not found.
- Runwork (an agent workspace) shows a "Simulate your AI work" button; what it does could not be confirmed — [Runwork](https://runwork.ai/simulate)

## Which products generate scenarios for any field on demand?

### Takeaway
On-demand generation exists, but mostly as an authoring tool for companies or instructors. Generating scenarios is becoming a basic feature, so quality, scoring and game feel will matter more than "any field".

### Cited Findings
- Anthropos Studio drafts a simulation from a job description in minutes, with editable characters, goals, scoring criteria and uploaded company documents [vendor] — [Anthropos Studio](https://anthropos.work/studio/)†
- Role Evolution takes any pasted job description and returns an "AI-native role simulation" showing the AI coworkers the role gains [vendor] — [Role Evolution](https://roleevolution.com/)
- An unnamed site turns a job description into a matching work scenario with custom stakeholders [vendor] — [simulator-gamma-gules.vercel.app](https://simulator-gamma-gules.vercel.app)
- Udemy instructors answer at most three questions to generate a role play [vendor] — [Udemy Role Play FAQ](https://teach.udemy.com/frequently-asked-questions-role-play/)†
- TrainerSim offers 190 AI characters across 12 industries (a fixed library, not open generation) [vendor] — [TrainerSim](https://www.trainersim.com/)
- Hand-authored or employer-specific: Forage's 300+ simulations — [Forage](https://www.theforage.com/about)†; Attensi's 700+ custom simulations — [Attensi event profile](https://futurebrancheseast.wbresearch.com/sponsors/attensi)†

### Inferences
- "Any field" is a weak headline claim because several tools already say it. A few fields done very well, with checked answers and known failure points, would be more credible.
- A learner-facing product that generates a playable, scored mission on demand was not found. Existing generators serve HR teams, instructors or job-description analysis.

### Gaps
- Whether Role Evolution is a playable simulation or a report about the role could not be confirmed. Its price and founders were not found.
- No independent evidence was found on the quality of generated scenarios from any vendor.

## What do users complain about, and what do they love?

### Takeaway
Complaints cluster around shallow content (Forage) and surprise billing and poor support (Coursera, Brilliant, and also TryHackMe). Praise for TryHackMe centers on being beginner-friendly, varied and engaging. This evidence is anecdotal and thin.

### Cited Findings

**Complaints**
- Forage: a review titled "Easy application process, but lacks depth in content" — [Glassdoor](https://www.glassdoor.ca/Reviews/Employee-Review-Forage-E4373038-RVW104422699.htm)
- Forage: one reviewer finds it a useful add-on to courses and certifications rather than a substitute — [Medium](https://medium.com/@may.viratikul/an-internship-you-could-complete-in-a-day-forage-a-review-a63332611767)
- Coursera: reviewers report being subscribed to both Coursera Plus and the single course, charges after cancelling, and slow support — [Trustpilot](https://www.trustpilot.com/review/coursera.org?page=10)†
- Brilliant: complaints about not showing the real price up front and about charges after cancellation, alongside very positive reviews — [Trustpilot](https://ie.trustpilot.com/review/brilliant.org?page=6)
- TryHackMe: a yearly plan auto-renewed without proper notice, and most rooms being Premium — [Trustpilot](https://ca.trustpilot.com/review/tryhackme.com?page=2)†; billing errors and duplicate charges — [PissedConsumer](https://www.pissedconsumer.com/tryhackme/RT-F.html)

**What people like**
- TryHackMe: praised as helpful for beginners, with "something for everyone" through puzzles, challenges and learning paths, and as making learning engaging — [Trustpilot](https://www.trustpilot.com/review/tryhackme.com?page=5)†
- Duolingo: no user quotes were gathered. Its 29% daily-user growth is the best available sign of habit — [Shareholder letter](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm)

### Inferences
- Honest billing is a cheap way to stand out: show the price early, send a renewal reminder, and offer one-click cancel.
- To beat Forage, a mission needs feedback on the learner's actual work and consequences for bad choices, not only a model answer and a certificate.

### Gaps
- Almost no Reddit content was retrievable. Claims about "what Reddit says" should not be made from these notes.
- No source was found on what users love in Duolingo (streaks, leagues, characters), and none for the claim that Coursera certificates are seen as worthless.
- No user reviews of AI role-play features (Coursera, Udemy, Anthropos) were found.

## What do people and companies pay, and what are the conversion and retention benchmarks?

### Takeaway
Consumers pay roughly $10-15 a month or $45-150 a year. Teams pay roughly $360-700 per person a year. India needs a much lower price, and education apps lose about three-quarters of annual subscribers at first renewal.

### Cited Findings

**Individuals**
- Median education app price: $9.99/month and $44.99/year, the highest yearly median of any category — [RevenueCat Education 2026](https://www.revenuecat.com/state-of-subscription-apps-2026-education/)
- Reference points: TryHackMe about $126/year — [HackerDNA](https://hackerdna.com/blog/tryhackme-pricing); Brilliant $149.88/year — [Subger](https://subger.com/en/service/brilliant-org); Anthropos Premium $49/year — [Anthropos](https://anthropos.work/blog/introducing-anthropos-premium-new-plan-to-invest-in-your-career/); HTB student plan $8-10/month — [HackerDNA](https://hackerdna.com/blog/hack-the-box-academy)

**India and price-sensitive markets**
- WebVeda (Ankur Warikoo) moved to a membership at ₹1,999 per year — [BuzzInContent](https://www.buzzincontent.com/influencer-marketing/creator-ankur-warikoo-changes-webveda-to-subscription-based-platform-11846364)
- Coursera introduced regional pricing in India, up to 60% lower — [CXOToday](https://cxotoday.com/media-coverage/coursera-introduces-region-aligned-pricing-to-make-learning-up-to-60-more-affordable-in-india/)
- Live AI courses in India are quoted at ₹30,000-₹80,000 (a course seller's figure) — [Masai School](https://www.masaischool.com/blog/ai-course-fees-india-2027/)†
- Jio AI Classroom offers a free foundation course, so basic AI literacy is already free — [Masai School](https://www.masaischool.com/blog/ai-course-fees-india-2027/)†
- UPI dominates payments in India, credit-card use is about 6-7%, and small payment friction causes drop-off — [Razorpay](https://razorpay.com/blog/?p=25666)
- Day-35 download-to-paid is 1.4% in India and Southeast Asia versus 2.6% in North America. Realized lifetime value is $14 versus $32 (grouped by developer region in at least the value figure) — [RevenueCat 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)†

**Teams**
- Udemy Team Plan: $30 per user per month, billed annually, for 2-50 people — [Udemy Business](https://business.udemy.com/?p=99918)†
- Anthropos Workforce: $699 per user per year — [Anthropos FAQ](https://anthropos.work/faq-hub/pricing-and-procurement/)

**Conversion and retention**
- Education apps: 24% of annual plans and 56% of monthly plans renew at the first renewal — [RevenueCat renewal rates](https://www.revenuecat.com/blog/growth/average-subscription-renewal-rates-by-app-category)
- Half of education trials (50.3%) last 5-9 days — [RevenueCat Education 2026](https://www.revenuecat.com/state-of-subscription-apps-2026-education/)
- All categories: trials of 17-32 days convert at 42.5%, versus 37.4% for 5-9 days — [RevenueCat trial length](https://www.revenuecat.com/blog/growth/free-trial-length)†
- All categories: apps with a hard paywall convert at a median of 10.7% by day 35 versus 2.1% for freemium — [RevenueCat 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)†
- AI apps earn 41% more per user but churn 30% faster — [PPC Land on RevenueCat](https://ppc.land/ai-apps-earn-41-more-per-user-but-churn-30-faster-revenuecat-finds/)
- Multiverse's last published completion rate was 52.6%, even with an employer involved — [Multiverse](https://www.multiverse.io/blog/multiverse-completion-rates)†

### Inferences
- Duolingo has about 20 paying subscribers for every 100 daily users (13.1M / 64.9M). This is an outlier built on scale and should not be a planning number.
- A realistic plan is 1-3% of sign-ups paying. At 1.4%, 10,000 Indian sign-ups give about 140 payers. At ₹1,999 a year that is about ₹2.8 lakh, before payment fees and AI costs.
- WebVeda's reported ₹100 crore from 5 lakh students is about ₹2,000 per student over five years, close to its new annual price. This is a useful ceiling check for mass-market India.
- A sensible price test is about $10/month globally, about ₹1,999/year in India with UPI, and $300-700 per person a year for teams.
- Annual churn makes one-off "skill packs" or a cohort or college licence worth testing beside a subscription.

### Gaps
- No education-specific trial-to-paid rate was confirmed.
- No verified rupee price was found for TryHackMe, Duolingo, Brilliant or Coursera Plus.
- RevenueCat data covers mobile subscription apps. A web-based product may behave differently.
- Scaler, Newton School and GrowthSchool prices were not found.

## Which similar companies failed or pivoted, and why?

### Takeaway
No AI skill-simulation startup was found that clearly shut down. Nearby companies show four repeating problems: content made cheap by AI, premium AI tiers that lose their value as costs fall, heavy costs from human delivery, and dependence on one funding source.

### Cited Findings
- **Ankur Warikoo's course business (India), closed May 2026 while profitable.** It had about ₹100 crore revenue and 5 lakh students over five years — [Business Today](https://www.businesstoday.in/latest/trends/story/makes-no-sense-to-continue-ankur-warikoo-shuts-down-profitable-rs100-crore-courses-business-531869-2026-05-17). He called AI's impact "huge" — [India TV](https://www.indiatvnews.com/trending/news/ankur-warikoo-shuts-down-profitable-rs-100-crore-courses-business-hints-at-huge-ai-impact-2026-05-16-1041375). WebVeda itself was not closed; it became a subscription — [BuzzInContent](https://www.buzzincontent.com/influencer-marketing/creator-ankur-warikoo-changes-webveda-to-subscription-based-platform-11846364)
- **Duolingo Max, premium AI tier being ended.** AI costs fell so far that role-play style calls moved into the standard paid plan — [WPXI](https://www.wpxi.com/news/local/duolingo-ending-its-highest-paid-tier-ai-costs-plummet/UCSEQPJ7ABEKRDTZS44MWCV3UE/)
- **Coursera and Udemy, merged in 2026.** Growth in core subscriptions was more than offset by weakness in individual certificates and Udemy's one-off course sales — [Coursera Q3 2026 10-Q](https://www.sec.gov/Archives/edgar/data/0001651562/000165156226000072/cour-20260930.htm)†
- **Strivr, pivoted from VR training to on-the-job error detection** — [UC Today](https://www.uctoday.com/immersive-workplace-xr-tech/strivr-frontline-intelligence-immersive-workplace-review/)
- **Forage, sold to EAB in 2024** rather than staying independent — [Campus Technology](https://campustechnology.com/articles/2024/04/23/eab-to-acquire-job-simulation-company-forage.aspx)
- **Multiverse, growing but strained.** Ofsted said it "needs attention": some apprentices were poorly matched to courses and too many left early — [FE Week](https://feweek.co.uk/ofsted-warns-multiverse-needs-attention-after-starts-stop-on-weakest-apprenticeships/)
- **Codedamn (hands-on coding platform)** shows a "Codedamn is Sunsetting" notice; the reason was not found — [Codedamn](https://codedamn.com/pricing)
- **Varsity Tutors for Schools (US)** declined as pandemic aid ended and districts asked for proof of learning gains — [The 74](https://www.the74million.org/article/major-virtual-tutoring-provider-shuts-down-experts-cite-lack-of-evidence/)
- **Edukoya (Nigeria)** closed after raising $3.5M, citing market readiness problems in scaling live teaching — [Techpoint Africa](https://techpoint.africa/insight/edukoya-shuts-down/)
- **Funding.** Edtech venture capital fell to under $3 billion by 2025, per Tracxn — [Rest of World](https://restofworld.org/2026/edtech-funding-collapse-k12-startups-ai-workforce/)

### Inferences
- Do not sell information or AI chat access. Both are heading toward free. Sell practice, honest scoring and proof of skill.
- Avoid VR and 3D hardware at the start. A 2D browser game is cheaper to build and reaches students on basic laptops and phones.
- Falling model costs help a small founder. Duolingo's figures suggest AI conversations can become very cheap, though multi-step agent missions will cost more than one short call.
- Measure learning gains from day one. Lack of evidence hurt tutoring providers, and "verified proof of skill" is where Coursera is heading.

### Gaps
- Why Forage sold, and for how much, was not found.
- Why Strivr changed direction was not stated in the sources; falling VR demand is a guess and is not claimed here.
- HolonIQ data and G2 reviews were not obtained.
