# Deal desk

Upload pitch decks, and find out who to meet first and what to ask them.

**[Try it](https://ai-projects-rwch.vercel.app/)**

It is built around a venture capital associate's day, for decks that come in by email.

| Step | What you do | What the tool does |
|---|---|---|
| 1. Decks arrive | Drop in the PDFs | Fills in a CRM row for each: sector, stage, who they sell to, amount raising |
| 2. Sorting | Look at three suggestions | Researches each industry, then scores startups against others like them |
| 3. Inviting | Edit the email and press send | Drafts it with your Calendly link, and opens it in Gmail or your mail app. When the founder picks a slot, Calendly puts it in both calendars |
| 4. Before the call | Add the time they booked | Writes a brief and questions. The calendar file reminds you 30 minutes before with all of them, and 15 minutes before with only the must-asks |
| 5. After the call | Paste the transcript | Shows which claims were overstated, understated or backed up, with the founder's words |
| 6. Deciding | Score the founders and choose | Adds rivals and news with links, updates the score, and drafts the reply |

No deck to hand? There are six samples and one sample call. The companies and their arrival dates are made up, and the AI's answers about them were saved earlier, so they work even when the site has no AI credit. Your own decks are read live.

## Keeping up with a busy week

- **Today** lists what to do in order: calls, calls to write up, decisions, invites with no reply, then decks to review.
- **Nobody gets buried.** The best scores come first, but once a deck has waited three days, the oldest one gets its own card. You can also sort the list by waiting time.
- **Status keeps up.** Half an hour after a call starts, it asks for the transcript. Three days after an invite with no call booked, it drafts a nudge. It can't see your inbox, so mark an invite you sent another way.
- **An updated deck replaces the old one.** It keeps your progress and shows what changed: the score, the amount raising, the figures, and claims that are new or gone. If you had passed or were waiting, the deal comes back to review. If two companies only share a name, you can keep both.

## Who does what

- **AI reads, searches and writes.** Five agents, each with one job: Reader, Researcher, Scorer, Call prep and Call reviewer. Their full instructions are on the "How it works" page.
- **Code checks and counts.** It confirms each quote is on the slide, redoes the sums, ranks the startups, keeps each status up to date and learns your preferences.
- **You decide.** Your score for the founders replaces the AI's. Nothing is sent until you send it.

## How the score works

Each startup gets 0 to 5 on seven things: problem, founding team, willingness to pay, switching costs and moat, government stance, low risk and, from Series A, financial performance.

- **The industry comes first.** Market size, growth and government stance are looked up before any startup is scored.
- **Like is compared with like.** Peers share an industry, a country and a rough stage. A seed battery company is never ranked against a Series A software one.
- **No proof, no score.** A mark needs words from the deck, or a source from the research. Without one it shows as unknown and counts as 2, so leaving something out never helps.
- **It learns from you.** All seven start equal. When you invite or pass, the weights move a few points towards what set that startup apart from similar ones. Every change is explained, and you can undo it or set a weight yourself.
- **It keeps showing you something else.** The third suggestion ignores what it has learned, so it can't quietly hide a type of founder you haven't picked before.

## Choices I made

| Choice | Why | What it costs |
|---|---|---|
| Learning is simple arithmetic | A few dozen decisions are too few to train a model, and you can see why a weight moved | It can't pick up subtle patterns |
| Results stay in your browser | Decks are confidential, so there is no database to leak | You can't share a list with a colleague |
| Email and calendar open filled in, with no sign-in | It works on day one, and nothing goes out by mistake | You press send yourself, copy the booked time over, and it can't read your inbox |
| Five separate agents | Each can be checked at the point it hands over | More calls than one big prompt |
| No summary of how founders "came across" | An AI reading a transcript can't judge that fairly | You have to write it |

## Which model does what

| Agent | Model | Why |
|---|---|---|
| Reader | Claude Sonnet 5.6 | Code checks every quote and sum it returns |
| Researcher | Claude Haiku 5.5 | Most of the cost is reading web pages, and code checks each link came from its search |
| Scorer | Claude Opus 5.6 | This is the judgement you rely on |
| Call prep | Claude Sonnet 5.6 | A draft you read and edit |
| Call reviewer | Claude Opus 5.6 | It has to notice what a founder didn't quite say |

To change one, add a setting such as `READER_MODEL` with the new model's id in Vercel, then redeploy. Research about an industry is looked up once and shared for 30 days. It is asked for by industry and country alone, so nothing from a deck is in it.

## What it can't do

- It can be wrong. The scores are a first sort and not investment advice.
- A deck with nothing similar in the list gets a score but no real comparison, and the tool says so.
- On slides that are only a picture, code can't check the quote. It keeps the AI's slide number, so you can look yourself.
- It reads up to 30 slides a deck and 12 decks at a time.

## Your decks

The PDF is opened in your browser. The text and a picture of each slide go through this site's server to Claude, Anthropic's AI, and the server keeps no copy. Anthropic has its own rules on how long it holds requests. Don't upload a deck you aren't allowed to share.

A deck can also contain hidden instructions for an AI. One of the samples does. The agents are told to ignore such lines, the tool shows them to you, and any score that quotes one is dropped.

A deck is only paid for once. Add the same file again and the saved result is used, even if you removed it in between. Answers for the sample decks are stored in the app, in `lib/saved-samples.json`.

## Run it

You need Node 22 or later and a [Claude API key](https://platform.claude.com/).

```bash
npm install
cp .env.example .env.local   # add your key
npm run dev
npm test
```

After changing the agents' instructions or a sample deck, replace the contents of `lib/saved-samples.json` with `{}`, run `SAVE_SAMPLES=1 npm run dev` and click through the samples, the call prep and the sample call for Ushmatherm. That asks the AI again and fills the file.

To put it online with Vercel, set the root directory to `vc-deal-desk`, add `ANTHROPIC_API_KEY`, and connect an Upstash Redis database. Redis holds the spending counters, shared industry research, and any sample answer that isn't stored in the app. By default everyone together can use $0.75 a day and one visitor $0.50. Change that with `DAILY_LIMIT_USD` and `VISITOR_LIMIT_USD`.

Built with Next.js, TypeScript and Claude.
