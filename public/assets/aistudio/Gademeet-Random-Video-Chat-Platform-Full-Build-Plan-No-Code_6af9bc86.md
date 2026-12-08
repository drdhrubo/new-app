# Gademeet: Random Video-Chat Platform — Full Build Plan

## Read this first (the honest warning)

Gademeet is a random, stranger-to-stranger video-chat app, the same category as Omegle and Chatroulette. Before the features and costs, understand what you are walking into, because it changes the whole plan.

- **Omegle, the biggest name in this category, shut down in November 2023** after a US$22 million child sexual abuse lawsuit, and its founder named child exploitation and attacks on the service as the reasons he closed it [8].
- **Apple's App Store rules single out your exact category.** Guideline 1.2 says apps "used primarily for pornographic content, Chatroulette-style experiences, random or anonymous chat... do not belong on the App Store and may be removed without notice" [23]. Random video chat is named directly.
- **This means a plain Omegle clone will be rejected or removed.** To survive on the stores at all, Gademeet cannot be anonymous and unmoderated. It must have real accounts, age checks, live content moderation, instant reporting and a fast ban system, from day one, not later.

You can still build a successful product here, but only as a **safety-first, moderated, account-based social video app** with a clear niche (language practice, making friends by interest, a specific country or community), not an anonymous "talk to any stranger" clone. The rest of this plan is built that way. If you want a truly anonymous clone, no-code tools and the app stores will not support it, and I would advise against it.

## Summary

- **What Gademeet is (recommended):** an account-based, age-verified, moderated video-chat app that pairs people by a shared interest or language, runs on Android, iPhone and web.
- **Recommended stack:** FlutterFlow (one project to all three platforms) + Supabase (accounts, data) + Agora (live video) + an automated moderation service for the live stream.
- **Timeline:** about 16-20 weeks to launch. This is longer than an ordinary social app because video infrastructure, matchmaking and moderation each add real work.
- **Year-one cost:** roughly **US$900-2,500+** depending on usage. Live video is pay-per-minute, so your biggest and least predictable cost is Agora video minutes (US$3.99 per 1,000 HD minutes after the first 10,000 free each month) [24]. This is the key difference from a normal app.
- **Biggest risks, in order:** (1) store rejection or removal for the category, (2) abuse and illegal content and the legal exposure that comes with it, (3) runaway video bills, (4) the empty-room problem (no one to match with at launch).

## Assumptions (tell me to change any)

1. Gademeet positions as **interest-based or language-practice video chat**, not anonymous "talk to strangers". This is what makes it approvable.
2. **18+ only** at launch. Allowing minors in random video chat is what destroyed Omegle; do not do it.
3. Accounts required (no anonymous entry). Phone or email sign-up with age confirmation.
4. You are solo and non-technical, launching from Bangladesh, building no-code.
5. Launch region: one country or language group first, to solve the empty-room problem.

## 1. Features

### Version 1 (MVP) — build only these

| Feature | What it does | Why it is essential |
|---|---|---|
| Account + age gate | Email or phone sign-up, 18+ confirmation, Sign in with Apple | Anonymous random chat gets removed from the stores [23] |
| Profile | Name, photo, interests, language | Needed for matchmaking and accountability |
| Interest / language pick | User picks 1-3 tags before matching | Turns "random stranger" into "shared-interest match", the approvable framing |
| Match / "Next" engine | Pairs two waiting users, "Next" finds a new one | The core of the product |
| 1-to-1 live video + audio | The actual video call (Agora) | The product itself |
| In-call text chat | Type during the call | Expected in this category |
| **Report button (in-call)** | One tap to report, ends call, flags both the clip and the user | Mandatory (Apple 1.2) [23] |
| **Block / skip** | Never match with this person again | Mandatory [23] |
| **Live moderation** | Automated nudity/abuse detection on the video stream + a human review queue | Without this, the app is rejected and legally exposed |
| **Ban system + admin panel** | You review reports and ban users fast | You cannot run this category without it |
| Account deletion | In-app delete | Mandatory on Apple |
| Terms, Privacy, Community Rules | Accepted at sign-up | Required by both stores |
| Published contact info | Easy way to reach you | Mandatory (Apple 1.2) [23] |

Notice how much of the MVP is safety. That is the nature of this category; it is not optional padding.

### Version 1.5 (after launch, with real users)

- Gender and country match filters
- Friends list and rematch with people you liked
- Text-only mode as a lighter option
- Virtual gifts or coins (first revenue)
- Face-blur or "mask" start, revealed as trust builds (a real safety feature)

### Later

- Group video rooms by topic
- Premium subscription (gender filter, region filter, priority matching)
- AI live translation of in-call captions (fits a language-practice angle)

### What to leave out

Anonymous no-login entry, under-18 access, and anything that nudges toward dating or "hot-or-not". All three are exactly what gets this category banned [23].

## 2. Tech Stack

| Layer | Tool | Role | Notes |
|---|---|---|---|
| App builder | **FlutterFlow** | One visual project → Android, iOS, web | Native video needs a custom action/widget for Agora; budget a freelancer for this one piece |
| Accounts + database | **Supabase** | Users, matches, reports, bans | FlutterFlow connects natively |
| **Live video** | **Agora** | The real-time video/audio calls | Pay-per-minute; see cost section. First 10,000 RTC minutes free each month [24] |
| Matchmaking | Supabase + a small cloud function / Realtime | Holds the "waiting" queue, pairs two users | The one genuinely technical piece; plan freelancer help |
| **Content moderation** | An automated video/image moderation API (nudity, violence, CSAM detection) + human review queue | Scans frames of live calls, flags abuse | Non-negotiable in this category. Budget for it |
| Push notifications | Firebase Cloud Messaging | "Someone is waiting to chat" | Free |
| Admin panel | A second FlutterFlow web app | Review reports, ban users | Reuses your skills |
| Landing / waitlist | Framer or Carrd | Build audience pre-launch | Free tier |

### Why FlutterFlow + Agora

- **FlutterFlow** is the only mainstream no-code builder that produces real native Android + iOS apps plus web from one project, and it lets you download the code so a developer can take over later.
- **Agora** is purpose-built for live video and integrates with FlutterFlow via a custom action. Its free tier (10,000 real-time minutes/month) lets you test before paying [24]. Alternatives like Daily, Twilio and Stream exist, but Agora has the most no-code community examples for this use case.
- **Trade-off:** the video call, the matchmaking queue and the moderation hook are beyond pure drag-and-drop. Plan to hire a FlutterFlow freelancer for roughly 15-30 hours to wire these three pieces. Budget is in the cost section.

### FlutterFlow plan

You need the **Basic** plan (push notifications, custom code, code download, store deployment). From FlutterFlow's pricing shown in rupees, Basic is about ₹11,700 billed yearly (~₹975/month). Learn on the Free plan for the first few weeks, then upgrade when you start wiring video and publishing.

## 3. Timeline (16-20 weeks to launch)

Assumes ~10-15 hours/week plus a freelancer for the hard parts.

| Weeks | Phase | What happens |
|---|---|---|
| 1-2 | Define + validate | Lock the niche (language/interest/country), write community rules, set up waitlist page, study Apple 1.2 and Google UGC rules |
| 3-4 | Design | 10-14 screens in Figma, test the match-and-call flow with 5 people |
| 5-6 | Foundations | FlutterFlow + Supabase set up, accounts, profiles, age gate, interest tags working |
| 7-9 | Video (freelancer-led) | Agora integrated, 1-to-1 call working, in-call chat and "Next" |
| 10-11 | Matchmaking | Waiting queue, pairing logic, skip/next tested with several devices |
| 12-13 | **Safety build** | Report, block, ban, admin panel, automated moderation hook, account deletion |
| 14 | Legal + store prep | Terms, Privacy, Community Rules, store listings, age rating, privacy answers, moderation plan to show reviewers |
| 15 | Closed beta | 30-50 testers (Apple TestFlight), stress-test moderation and matching |
| 16 | Submit | Submit to both stores with a clear note explaining your moderation and age systems |
| 17-20 | Review + fixes + launch | Expect at least one Apple rejection round in this category; fix and resubmit, then launch to your waitlist in one region |

**Launch rule for this category:** matching only works if two people are online at the same moment. Launch in one country/timezone/language and drive everyone online in the same hour windows, or the room is always empty.

## 4. Cost Breakdown

### Fixed costs

| Item | Cost | Frequency | Source |
|---|---|---|---|
| FlutterFlow Basic | ~₹11,700 billed yearly | Yearly | FlutterFlow pricing |
| Apple Developer Program | US$99 | Yearly | Apple [23] |
| Google Play account | US$25 | One-time | General knowledge; confirm at sign-up |
| Supabase | Free tier, then ~US$25/mo Pro | Monthly | Estimate |
| Domain | ~US$12 | Yearly | Estimate |
| Freelancer: Agora video + matchmaking + moderation wiring | ~US$300-900 | One-time | Estimate; this is the key extra cost vs a normal app |

### The variable cost that defines this app: live video minutes

Agora bills per minute of video. Published rates [24]:

- First **10,000 combined real-time minutes free every month**
- **Video (HD):** US$3.99 per 1,000 minutes after the free tier
- **Voice:** US$0.99 per 1,000 minutes
- Prepaid bundles give small discounts (e.g. 250,000 minutes ≈ US$230) [24]

What that means in practice (estimates, HD video, two people = 2× minutes billed):

| Daily active users | Avg minutes each/day | Billable video minutes/month* | Est. Agora cost/month |
|---|---|---|---|
| 50 | 10 | ~20,000 | ~US$40 |
| 200 | 15 | ~170,000 | ~US$680 |
| 1,000 | 15 | ~890,000 | ~US$3,500 |

*Rough: each call minute is billed for both participants; first 10,000 free subtracted. These are ballpark figures to show the shape, not a quote.

**On top of video, add the moderation API**, which also charges per minute or per frame scanned. Budget a similar order of magnitude to video in the early months. This is why unlimited free random chat has no sustainable business model unless you monetise early.

### Year-one scenarios (estimates)

| Scenario | Includes | Approx. year-one |
|---|---|---|
| **Lean (small beta)** | FlutterFlow Basic, Apple, Google, domain, Supabase free, freelancer ~US$300, light video use within/near free tier | ~US$900-1,300 |
| **Growing (hundreds of DAU)** | Above + Supabase Pro + ~US$400-700/mo video + moderation | ~US$6,000-12,000 |
| **Scaling** | Video and moderation dominate; must be funded by revenue | pay-as-you-grow, revenue-dependent |

The headline is simple: **a normal social app's cost is roughly flat; a video-chat app's cost grows with every minute used.** You must have a way to earn money per active user (subscription, coins, ads) before you scale, or usage will bankrupt the app.

### "Gademeet" name check

I searched for an existing app, company or domain called **Gademeet** and found nothing registered, so the name looks open. That is not a legal clearance; before you spend on branding, check trademark databases in your target countries and that the domain and store names are free. I could not confirm the .com was available from the search, so check a registrar directly.

## 5. Rules you must meet to get approved (and stay on the stores)

1. **Apple 1.2:** random/anonymous Chatroulette-style chat is named as unwelcome and removable [23]. Your defence is: accounts required, 18+ age gate, automated live moderation, instant report, fast ban, published contact. Write a clear reviewer note explaining all of this.
2. **Apple 1.1.4:** no app used primarily for pornography or hookups [23]. Market Gademeet as interest/language chat, never as dating or "meet strangers".
3. **User-generated content requirements (both stores):** filter objectionable content, report mechanism with timely response, block abusive users, published contact [23].
4. **In-app account deletion** (Apple): required.
5. **Sign in with Apple:** required if you offer Google/social login.
6. **Age assurance:** 18+ only, stated clearly. Both stores are tightening child-safety rules; an app that lets minors video-chat strangers will be removed.
7. **Illegal-content duty:** you must detect and report child sexual abuse material. This is a legal obligation in most countries, not just a store rule. Your moderation provider must support this, and you need a documented takedown-and-report process.

Check both stores' current guidelines right before you submit; this category's rules tighten often.

## 6. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Store rejection/removal for category | **High** | Fatal | Accounts, 18+, live moderation, fast bans, clear reviewer note; position as interest/language, not anonymous |
| Abuse, nudity, illegal content | **High** | Legal + reputational + removal | Automated moderation on every call, human review queue, instant ban, CSAM detection and reporting process |
| Runaway video + moderation bills | High | Can bankrupt the app | Caps on free minutes per user/day, monetise early (coins/subscription), prepaid Agora bundles, alerts on spend |
| Empty rooms (no one to match) | High | Dead product | Launch one region/language, run "chat hours", seed with a small paid or invited starter community |
| The video/matchmaking build is too technical | Medium-High | Delay | Hire a FlutterFlow freelancer for the Agora + queue + moderation wiring |
| Legal exposure (what killed Omegle) | Medium | Severe | 18+ only, strong moderation, clear terms, documented abuse-reporting; consider a lawyer review before scaling |
| Payment from Bangladesh for store/infra accounts | Medium | Delay | Confirm an international card works for Apple, Google, Agora and Supabase before week 14 |

## 7. Monetisation (needed early here, not optional)

Because every minute costs you money, Gademeet must earn per user sooner than a normal app:

- **Coins / virtual gifts:** users buy coins to send gifts or to get priority/longer matches. Common and effective in this category. Digital goods must use the stores' in-app billing.
- **Premium subscription:** gender filter, country filter, priority matching, longer calls. The classic revenue driver for video-chat apps.
- **Rewarded ads:** watch an ad to earn extra chat minutes; ties revenue directly to the cost it offsets.
- **Free-minute cap:** give each free user a daily minute allowance; past it, they subscribe or watch ads. This protects your video bill.

## 8. Success metrics (first 90 days after launch)

| Metric | Target |
|---|---|
| Waitlist before launch | 500+ in one region/language |
| Median wait time to get matched | under 20 seconds during chat hours |
| Reported calls reviewed within | 15 minutes |
| Bad-actor ban action within | 1 hour |
| Sign-up → first completed call | 40%+ |
| Day-7 retention | 15%+ |
| Paying/ad-supported users covering video cost | reach break-even on variable cost before scaling spend |

## Next steps

1. **Decide the angle.** Tell me: is Gademeet (a) language-practice video chat, (b) interest-based "make friends", or (c) a specific country/community? This decides positioning, store approval and matchmaking.
2. **Confirm 18+ only** and accounts required. If you want anonymous or under-18, stop; the stores and the law will not allow it and I would advise against it.
3. **This week:** set up a waitlist landing page for one region/language and start collecting emails.
4. **This week:** create a free FlutterFlow account and a free Agora account; follow a FlutterFlow + Agora video-call tutorial to see the core work end to end.
5. **Check now:** that you have an international card for Apple, Google, Agora and Supabase sign-ups.
6. **Confirm the name:** check trademark and domain/store availability for "Gademeet" in your target countries.
7. **Send me your angle and region**, and I will write your Community Rules, Terms and Privacy outline, the full screen list, the Supabase database design, the reviewer note that explains your moderation (the thing most likely to get you approved), and your launch-week "chat hours" plan.