# Sales automation prototype (separate test app)

A separate copy of the Amuwa sales flow for testing. It is **not** connected to the main Amuwa Sales Admin: its own page, its own server functions, nothing shared except the outside services you give it keys for.

**What it does:** you add a lead on the page. The page then runs the flow. Only the **welcome** goes at once. Awareness Day 1 on WhatsApp follows 2 minutes later (never together with the welcome, and it waits if the welcome failed), then the AI call, the email and every next step of the Timeline, 2 minutes apart. An uploaded list works the same way after Trigger. The leads you add send **real** messages, calls and emails. The 13 sample leads on the page are never sent anything.

## Important to know
- **Keep the page open.** The page is the clock. If you close it, the flow stops, and it carries on from where it was when you open it again (nothing is sent in a burst).
- **One tab at a time.** A second tab of the same browser says "Already open in another tab" and does nothing until you press Use this tab or close the first one; two running tabs would send every message twice. Another browser or computer has its own leads: do not add the same number there while you test. Check: `test/one-tab.js`.
- **No connection, no pretending.** A lead added while the page is connected only ever gets real sends. While the page is connecting, offline or asks for the password, its steps show "Waiting for the connection" and go on by themselves afterwards. Checks: `test/connection.js`, `test/soak.js` (many leads, random replies and failures).
- **Data is stored in the browser** you use, not on the server. Reset demo data (left bar) starts over.
- **Replies** come back only when the reply store and `REPLY_SECRET` are set up and the WhatsApp panel calls `/api/reply`. Without that, press the reply buttons in the lead's panel to move a lead on.
- **Cost and limits are real.** The same WhatsApp template (booking_service) and the same Resend free plan (100 emails a day, shared with the main app). Bolify's phone line takes one call at a time, so a call can come a few minutes late.
- **Never an Awareness message after a Yes.** Before every real message, call and email the page looks for a new reply. If it cannot look (no internet, the reply store does not answer), nothing goes: the message waits and it looks again every 15 seconds, and Campaign plan says so. A computer clock that runs ahead no longer makes a new Yes look old. Check: `test/yes-stops-awareness.js`.
- **Never all at once.** Steps that had to wait (an unclear reply you decide about later, a card approved late, the computer slept with the page open) go on one by one with the normal gap. Check: `test/no-burst.js`.

## Setup (about 10 minutes)
1. Put this folder in its own GitHub repository.
2. In Vercel: **Add New > Project**, choose that repository, leave every setting as it is, **Deploy**.
3. In the Vercel project: **Settings > Environment Variables**, add the values listed in `.env.example` (at least `DEMO_PASSWORD`, then the ones for the channels you want real). Choose a password of your own for `DEMO_PASSWORD`. Then **Deployments > Redeploy** (a deployment never sees settings added after it was built).
4. Open the site. It asks for the password once. The top bar says which channels are real and which are simulated.

Safety: without `DEMO_PASSWORD` nothing real is sent. Set `TEST_NUMBERS` (10-digit numbers, comma separated) so only your own numbers can ever get a message. Never put keys in the code or in git.

## Where the values come from
- `PANEL_SEND_WEBHOOK_URL`, `PANEL_WELCOME_WEBHOOK_URL`: the same two addresses the main app uses (Vercel settings of the main project).
- `BOLIFY_API_KEY`, `BOLIFY_ASSISTANT_ID`, `BOLIFY_DIALER_ID`, `BOLIFY_EARLY_CALL_ASSISTANT_ID`: the same as the main app (`Bolify_API_KEY` is also accepted as the key's name).
- `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS`: the same as the main app. Emails also need the **Redis store** (see Replies below): it keeps each email's words and who unsubscribed. Without it no email goes out and the page says so.

## Message library
**Message library** (Outreach, under Content plan) is one set of WhatsApp messages for each kind of business (13) and each kind of seller (Manufacturer, Wholesaler, Retailer), plus a General set. A set is made the first time you open it, with one card for each WhatsApp day on the Timeline. Open a card to write it, use **Write it with AI** (the AI is told the kind of business and seller, and only ours from the fixed list), then approve it; **Write N empty with AI** and **Approve all ready cards** do a whole set. **Fill from my current messages** copies the approved Content plan messages into the empty cards of the General set. Sets are kept in this browser (`lib` in the saved data).

**Used for sending.** Add lead asks for the **kind of business**, a required **search list** with the library's own names (so everyone spells it the same; typing "fashion" or "garment" finds Clothing, "salon" or "beauty" finds Salon, and so on), plus **Other…** where the person types the industry (an industry typed that matches nothing becomes Other by itself). **City** is a search list too (about 100 Indian cities; any other city can still be typed), and optionally the **kind of seller**. A lead who chose Other gets the common (General) messages, unless what they typed is exactly one of the library's names (then it counts as that one). Each WhatsApp message of that lead then comes from the approved card of its set for that stage and day; with no kind of seller, the business's sets are tried in the order Manufacturer, Wholesaler, Retailer. If that set has no approved card for the day, the General set is used, and then the usual Content plan card. Leads that arrive without a kind of business (uploaded lists, the sample leads) get the Content plan messages as before. The lead list has an **Industry** column (with the kind of seller under it), the search box also finds a lead by industry, the lead panel shows its business type and each message says which set it came from. Emails, AI calls and the carousel are not by business type.

## Videos
**Content plan > Videos** is the same grid as in the main app: kinds of business down the side (**Any business** first), services across the top, one MP4 (up to 16 MB) in each box. Click an empty box to add a video, a filled one to watch, replace or remove it. The **+** at the end of the services adds to the Services list; the **+** under the businesses adds a row to this grid. A service with videos can be hidden but not removed. The videos are kept **in this browser only** (IndexedDB; the list is `vids` in the saved data), so another computer does not see them and Reset demo data removes them. Browser check: `test/videos-page.js`.

**The welcome carries the video.** A lead added by hand (source Manual) gets one common message with a video on top; only the video and the kind of business in line 2 change (`vidText`, words per kind in `VID_WORD`). The panel also gets that word alone as `business_type`, so the team can write its own lines there, e.g. `{{1.business_type}} walon, ...`. "Do they already know us?" = Yes with a service: that service's video for their kind of business, else its "Any business" one. No, Not sure or no service: the AIQR video. No video stored, or another source: no welcome, WhatsApp Day 1 goes instead (the video welcome is the only welcome). Add lead says which video will go before you press Add lead. It goes to the panel's welcome workflow (`PANEL_WELCOME_WEBHOOK_URL`, or `PANEL_SEND_WEBHOOK_URL` when that is not set) with `template_name` = `service_update` (More Info / Stop) and the video's address in `video_url`, so that workflow sends `service_update` with the video from `video_url` and the words from `var_1` to `var_4`. When a video is first needed the page puts it online in the Redis store (`api/video.js`, kept 3 days, address with a long random code), so the Redis store must be connected. Browser check: `test/video-welcome.js`.

## Carousel
**Content plan > Carousel** is the page from the main app: one carousel for each kind of business and kind of seller, plus a General one. 2 to 10 cards, each a picture, a title (160 letters) and a button that opens a link; Save draft, Mark in review, Approve. Any change to an approved one makes it a draft again. The demo starts with approved ones for General, Salon, Clothing and Restaurant (retailers) and one in review for Health. Your own pictures stay in this browser (like the videos); the sample pictures are in `public/carousel`.

**It goes by itself, 30 minutes after the welcome** (in the demo: one and a half times the time between steps): the lead's own kind of business, else General. It needs no template, but WhatsApp delivers it only within 24 hours of the person's own message, so it goes once they have replied: at 30 minutes, or soon after a later reply. Never replied, a No or STOP = never; an unclear reply waits for a person. Each lead gets it once, and a move to the next stage does not cancel it. Leads added by hand, from Meta Ads and from Crocodial get it. The lead's Flow shows where it stands, "What they received" shows the cards. On/off is at the bottom of the page.

**Real leads** get it on their phone only when the four `PANEL_API_...` / `PANEL_...` values in `.env.example` are set in Vercel; until then their Flow says it was not sent. Then "Send this carousel as a test" appears (send "Hi" from your phone to the business number first). **No real carousel has been sent yet**, here or in the main app, so test with your own number first. Check: `node test/carousel.js`.

## The Content plan page
WhatsApp, Email and RCS show every message as a card you can read: day, status and the first lines, one row for each stage, with how many are approved and a filter for the rest. A number on a tab = messages there that are not approved yet. The buttons at the top show only what there is to do: **Write N empty with AI**, **Approve all N** (it names them first; only the open channel) and **Read and approve N** (one after the other). **As a customer sees it** shows a whole stage in order (welcome video, WhatsApp, carousel, AI call, email) for a chosen kind of business, picked exactly as the sender picks it, and says what would be held.

A click opens the message: the words on the left, how the customer sees it on the right. **Nothing changes until Save draft, Mark in review or Approve is pressed**, also when the AI wrote it, so leads keep getting the old words meanwhile; closing with unsaved words asks first. The Message library's sets use the same page. Check: `test/content-page.js`.

## Writing cards with AI
In **Content plan**, open a message and press **Rewrite with AI** above the words (**Write it with AI** when it is empty). Tap what should change (Shorter, Funnier, Simpler words, More curiosity, Start with a question, Totally new idea) or type it, choose the language and what it is about, and the new words fill the boxes. Only that message changes, and nothing is saved until you press Save draft, Mark in review or Approve; **Put the old words back** undoes it. An approved message keeps its old words until you save the new ones. **Write N empty with AI** fills every empty card of the open channel (for example a new day you added on the Timeline). Needs `ANTHROPIC_API_KEY` in Vercel (make a new key for this app). Only the messages' own words, stage, day and title go to the AI, never a lead's name, number or email. Each card costs a few paise.

## Replies from WhatsApp (Yes / No / Stop)
The first message after a Yes or More Info (Engagement Day 1) sends people to the company website, https://amuwa.com.
When someone gives a positive reply (**Yes**, or any button such as **Check now** or **More info**), the old stage's waiting messages stop and the next stage's messages start: from Awareness to **Engagement**, whose Day 1 goes at once, then its own days. The same button tapped twice within 20 seconds counts once. In the first 2 minutes after the first Engagement message another Yes changes nothing (they are only chatting); a later one moves the lead to Qualification. Typed **More**, **Check** and **I want website** (or AIQR, CRM, ads...) are a Yes too. **No** lets the messages continue (a second No closes the lead), **Stop** opts out. Check: `test/yes-to-engagement.js`. The panel sends replies to `/api/reply?key=<REPLY_SECRET>`; the page asks `/api/replies` every 10 seconds and applies them with the same rules as the buttons in the lead panel. Setup, once:
1. Vercel project of this app > Storage > add **Upstash Redis** (free; it sets its own variables).
2. Add `REPLY_SECRET` (a long random value you make up) and redeploy.
3. In the WhatsApp panel add `https://<this app>/api/reply?key=<REPLY_SECRET>` as an **extra** place replies are sent. Keep the main app's address as it is.
Replies are kept for 24 hours and only apply to leads added in this prototype. Sample leads are never touched.

## Before you show it to a customer
1. Press **Reset demo data** (left bar), so the sample leads start fresh: they finish their flow in about 25 minutes.
2. Choose **Sample mode** in the password window to show everything without sending, or enter the password to send real messages to your own number.
3. For the video welcome, add at least the **AIQR / Any business** video in Content plan > Videos in the browser you will use.
4. Campaign plan > Time between steps: **30 seconds** shows the whole flow in a few minutes.
5. Tara works in Sample mode too: open her and tap the dashed example to show an approval card. A sample lead with a carousel: open Ananya Desai or Arjun Patil.

The sample leads, "Simulate a new lead" and the example list in Upload CSV use made-up numbers and are never really messaged. Check: `node test/demo-ready.js`.

## Emails: one for each lead
Every email is made for the lead who gets it: **one picture** about the service they need, for their kind of business and with their business name on it, a button to the web app with their code, and an **Unsubscribe** link. No service and no kind of business saved: they get the picture with all the services.
- They go in Awareness (Day 4, 8, 11, 18) and in Engagement (Day 4, 8); change the days on the Timeline. The first one of a stage goes 2 minutes or so after its first WhatsApp message (in Awareness after the AI call too). A Yes cancels the Awareness emails that are still waiting, and the Engagement ones take over.
- The AI writes the words (Hinglish). Only the kind of business, the kind of seller and the service are sent to it, never a name, number or address. Prices, numbers, free offers, guarantees, made-up facts and "our call" are refused; then, or when the AI cannot answer, checked standard words about the service are used and the lead's Flow says why.
- **Read it before it goes:** open a lead and press **Show the next email**. That is the very email that is sent. **Write again** makes a new one.
- **Your own words for a day:** Content plan > Email > open the card > Words > "Our own words, the same for everyone".
- **Unsubscribe** asks once, then no more emails go to that address (WhatsApp is not changed). Only a one-way code of the address is kept.
- Code: `api/email.js` (writes), `api/email-picture.js` (draws), `api/send.js` (sends), `api/unsub.js`, words and rules in `lib/email/words.js`.
- Checks: `npm test` and `node test/email-page.js`.

## Pictures for cards
In Content plan, open a WhatsApp or Email card and use **Picture on top**: **Upload my own** (kept in this browser, put online when it is first sent) or **Draw one with AI**. Describe what it should show (or leave it empty): Claude draws a flat illustration (it cannot write words on it), the app turns it into a PNG and keeps it in the Redis store for 30 days. It is used once you save the message: it becomes the WhatsApp header and the email picture for that card. Without a picture of its own a card uses the standard banner. Needs `ANTHROPIC_API_KEY` and the Redis store. The picture address is public (`/api/image?id=<long random code>`) because WhatsApp and mail apps must be able to open it.

## Tara, the assistant
Her round face waits in the **bottom right corner** of every page, as in the main app. A click opens the chat at the side: questions about the leads, messages, calls, emails or how something works, in English or Hinglish. The page sends a summary of its data with each question (totals, what is blocked, cards, Timeline, carousels, up to 120 leads, `askData` in `public/index.html`) to `api/ask.js`, where Claude answers. **Phone numbers and email addresses never go to the AI**; names, businesses and replies do. What she knows about the app is the guide in `api/ask.js`: keep it current when behaviour changes.

**She can do six things, each only after a tap on Approve:** log a contact result, decide a lead in Needs review, move a lead back to Awareness, reopen a lead closed for no reply, pause or resume a batch, and open Add lead with the name and business filled in. The AI only names the action and the lead; the page checks it, writes every word of the card from its own data (`askCard`) and does it with the same functions as the normal buttons (`askRun`). A card works once, for 10 minutes, and only while it is still true; after a reload it is dead; typing "yes" is not approval. The lead's history says "by you, via Tara". She never triggers a list, sends a message, approves content, changes settings or deletes.

Free questions need the password and `ANTHROPIC_API_KEY`. In **Sample mode** the page itself, without AI, answers the four ready questions and understands simple requests such as "Mark Meera Nair as interested, wants a demo" (`askDo`). The chat is kept in the browser tab only. Check: `node test/tara.js`.

## Checks
`npm test` checks the server (password, test list, the exact messages sent). Locally: `node dev-server.js`.

## Files
`public/index.html` is the whole page. `api/send.js` sends one WhatsApp message, call or email. `api/write.js` writes a card with Claude. `api/status.js` tells the page which channels are connected. `public/amuwa-banner.png` is the standard picture used in WhatsApp.

## Look and feel
Stage names follow the main app: Awareness, Engagement, Qualification (Win and Lost on the Report page). Leads > Report counts the leads in this browser by stage, by days, by product or by lead source.
The screens use the same styles, colours, icons and layout as the Amuwa Sales Admin (`public/css`, `public/icons.js`, `public/logo.png` are copies). The sample data and the flow engine are the prototype's own; nothing here reads or changes the main project.

## On a phone
Up to 700px wide the page has the same phone layout as the main app: a bar at the bottom (Leads, Content, Campaign, Report, and More for the whole menu), leads as cards, the Content plan as a list of days, big Timeline buttons, and side panels over the whole screen. All of it is in `public/css/mobile.css`, loaded last; computer and tablet screens do not change. Table cells carry `data-label` (the words above the value on a phone), so a new column needs one. Check: `node test/phone.js`.

## Phone numbers and country code
In Add lead the **phone number is required**: a country drop-down (+91 India first; also USA / Canada, United Kingdom, Pakistan, Bangladesh, Nepal) and exactly **10 digits** without the code. The code is saved on the lead (`cc`, +91 for older leads) and is what the WhatsApp panel and the AI call receive (`fullPhone` in `api/_lib.js`). The same 10 digits with a different country code count as a different person. **Business name is required** too (labelled Business name in the form).
