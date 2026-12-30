# AI Job Interview Simulator

SDU · AI in Accounting and Business

The local simulator runs in Codex with Python 3.9+ and the standard library. The separate website uses Cloudflare Workers AI. The recorder makes no network requests. Codex still processes the conversation and any material it reads.

## Version 1 — Website

[Open the deployed simulator](https://sdu-interview.anu-ai-projects.workers.dev) · [Website source](website/)

Select **Start Interview**, answer one AI knowledge question, then answer a practical follow-up based on your first response. Only then will the site show strengths, knowledge gaps, corrections and recommendations. Review both exchanges and download the complete text transcript before restarting or closing the tab.

### Offline checks

Use a current Node.js LTS release with npm (Node 22 or 24 recommended). From the repository root run

```sh
cd website
npm test
```

Tests use Node's built-in runner and require no installation, login or network connection. Only [test/](website/test/) uses mocked AI or HTTP results. The interface test simulates browser controls without rendering a page. No transcripts are saved by tests.

### Setup and live preview

Run the following inside `website/` when ready to use an authorized Cloudflare Workers Free account.

```sh
npm install
npx wrangler login
npx wrangler whoami
npm run dev
```

Open the localhost URL printed by Wrangler. Use a modern browser on localhost or HTTPS. The [configuration](website/wrangler.jsonc) serves [public/](website/public/) as [static assets](https://developers.cloudflare.com/workers/static-assets/binding/) and routes API calls to the [Worker](website/worker.js). The AI binding is remote even in local development. Starting an interview uses real Cloudflare inference and consumes the account's allowance. A static file server alone cannot run interviews.

The server uses the [Workers AI binding](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/) with [Meta Llama 3.3 70B FP8 Fast](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/). No browser API key or separate model subscription is required. Check [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) before use. The documented free allocation is 10,000 Neurons per day across the account, resetting at 00:00 UTC. Usage varies with input and output lengths. Stay on Workers Free and wait for reset if the daily allowance runs out.

### Deployment when authorized

1. Confirm the intended Free account, Workers AI access and a workers.dev subdomain. Choose an unused Worker name in the config to avoid updating another project. Keep the SQLite migration for the first deployment. [SQLite Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) are available on Workers Free with separate limits.
2. Run `npx wrangler deploy --dry-run` inside `website/` to check the bundle. Check the preview on desktop and mobile, including retries, restart and the downloaded text. Compare the follow-up with the first answer and check all feedback against both responses.
3. Only when ready to publish, run `npm run deploy` in that directory. Wrangler applies the migration and uploads the Worker and public assets. Keep credentials outside the public directory and Git. For open public access, consider rate limiting or access controls to protect the shared free quota. Anyone with the URL can otherwise start sessions.

### Data and limits

Each session normally makes three AI requests. The server validates order, accepts up to 1,500 characters per answer, limits questions to 350 characters and each feedback section to 700. Failed or malformed AI results produce a visible error. Retry unchanged input after a network failure so the server can return an already completed step. No fallback interview is generated.

Answers go to Cloudflare Workers AI. A random session identifier stays in page memory. The Worker schedules deletion of session data after 30 minutes from the last successful step. Restarting or refreshing loses browser access to the prior session. Downloaded files remain on your device. Do not enter sensitive information. Questions are generated from the server instructions and conversation. The website has no access to the private course files or local interviews. AI feedback can be wrong and is for practice only.

## Version 2 — Local interview

Open this project directory in a **new Codex chat** and send just the following message.

```text
Start interview
```

[AGENTS.md](AGENTS.md) routes the message to the [interview skill](skills/interview-simulator/SKILL.md). No separate skill installation or API key is needed for the recorder. Answer one question per turn as a junior business analyst. Expect 4–6 questions over roughly five minutes, progressing from AI concepts to a business or accounting decision. Say “skip” to move on or “cancel” to discard an unfinished session.

Feedback comes after the scenario and covers performance, strengths, gaps, corrections, suggested answers and sources. The [recorder](skills/interview-simulator/session.py) saves each completed interview automatically as `interviews/local/YYYY-MM-DD-<id>.md` using UTC. Duration includes pauses from the first question to the last response, excluding feedback preparation. Timing is approximate and there is no hard timeout.

The ignored local folder holds a hidden JSON draft during the session. Closing the chat without cancelling can leave a draft behind. Remove abandoned drafts when no longer needed. Git exclusion does not encrypt files or remove chat history. Avoid sensitive candidate or employer information.

## Live tests and AI assistance

| Version | Successful live test | Evidence |
| --- | --- | --- |
| Website | The project author reports completing the two-question interview and receiving feedback on the deployed site. | Author-reported live run. The automated tests below use mocked responses. |
| Local | A five-question interview progressed from AI fundamentals to an invoice approval decision in 5 minutes 6 seconds. Feedback followed the final answer and the recorder saved the interview locally. | Observed in the Codex session. The transcript remains private. |

AI assisted with development, including implementation, documentation and tests. The candidate also used AI assistance to prepare interview responses. These runs demonstrate the interview workflows. They do not measure unaided candidate performance or independently validate the accuracy of AI feedback.

## Course knowledge base

As of 2026-12-30, the [source register](knowledge_base/sources.md) covers 26 of 26 assigned links. Each local study file contains an original summary, a difficulty-rated question and an expected answer. Start with [01](knowledge_base/study/01.md) or select a topic in the register.

All 26 sources have partial coverage. Evidence includes 25 video descriptions, chapter markers for 01, the public Coursera syllabus for 02 and selected third-party summaries or transcript excerpts. No complete transcripts or enrolled lessons were collected. Treat the practice answers as examples and verify them against full materials before formal assessment.

## Add authorized course evidence

1. Place an authorized transcript in `knowledge_base/transcripts/08.txt` or course notes in `knowledge_base/course_materials/08.md`, replacing 08 with the registered ID. Use a suffix for additional files, such as `08-lecture-2.md`. Plain text or Markdown is easiest to read.
2. Record the ID, provenance, permission for use with Codex, review date and covered sections in the register or an ignored companion note for private details. Keep copyrighted material in ignored directories. Update coverage only after checking the actual content.
3. Start a fresh session. The skill checks both directories each time. No import command is needed. Update public study files only with original summaries and exercises.

## Local simulator verification

Run `python3 -B -m unittest discover -s tests -v` from the project root. Tests use synthetic placeholders in temporary directories. They check the instructions and recorder, without invoking a live model. A fresh chat is needed to verify actual conversational behavior.
