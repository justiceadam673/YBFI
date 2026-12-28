# YBFI

The website of Young Builders Foundation International. It is one Next.js app: the pages, the backend and the sign-in all live here, and the data is in MongoDB.

## Run it on your computer

1. Install Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local` and fill in `MONGODB_URI`.
3. Run `npm install`, then `npm run dev`, and open http://localhost:3000.

`npm run typecheck` checks the types. `npm run build && npm start` runs it as it runs on Vercel. `npm test` checks the backend of a running copy; see the top of `tests/backend.test.mjs`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app/(site)` | One small file per page address. Pages in `(members)` need sign-in. |
| `src/views` | What each page shows. |
| `src/components` | Parts shared between pages. |
| `src/app/api` | The backend, one folder per address. |
| `src/server` | Database, sign-in, files, email and AI. Never sent to the browser. |
| `src/lib/api.ts` | How the pages call the backend. |
| `android` | The Android app that opens this website. See its own README. |

Simple collections (announcements, messages, books, blog and so on) share one route. `src/server/resources.ts` says who may read and change each one.

## Settings

All settings are environment variables, listed in `.env.example`. Only `MONGODB_URI` is required.

## Email and WhatsApp to many people

Admins write to many people at `/admin-outreach`. `src/server/mailings.ts` sends the emails and holds the daily limit, which stays under Gmail's 500 a day. What is left over goes out through `/api/cron/mailings`. WhatsApp messages are never sent by the server: each chat opens on the admin's phone. Everyone in `opt_outs` is left out of both.

GospelBuddy answers from the recordings on the Messages page. After an upload, `src/server/listener.ts` cuts the recording into five-minute parts, has Google's Gemini write down each one (collection `transcripts`), and writes notes with times from that text (collection `message_notes`). It runs in `/api/recordings/run`, one recording at a time, and goes on where it stopped when the free Gemini plan is busy. Admins correct the notes with the notebook button on each message. Notes on the first recordings are in `src/data/messageNotes.ts`. The transcripts name members, so only admins may read them.

## Details every member gives

Everyone fills in `/details`, with a picture, before the members' pages open, once after sign-up or the next time an older member comes back. `src/lib/details.ts` lists the details and checks them. An account without `details_at` or a picture is sent there by the members' layout and the home page, and `requireUser` refuses its API calls. Members change their details on `/profile`; only admins see them, in `/admin-users`, except the picture and the birthday.

## Birthdays

`src/server/birthdays.ts` finds whose birthday it is from the day and month in their details, on Nigeria's clock. Each member sees the celebration once, the next time they open the home page, and up to seven days late. The home page keeps the wishes for that week, and for 30 days for the person themselves. `birthday_cards` holds who has seen and prayed over one birthday in one year, and `birthday_wishes` what people wrote.

## Admins

Each admin signs in with their own account; there are no shared passwords. To make the first admin, set `ADMIN_SETUP_CODE`, sign in, open Manage Users and enter the code. The code stops working once an admin exists. After that, admins are added and removed in Manage Users.

The super admin is the account whose email is in `SUPER_ADMIN_EMAIL`. In `/billionaires-corner/members` they see and correct everything members record, and choose the admins of the Corner, who do the same but never see reasons or notes and can't correct their own record. Nobody opens the Corner before the super admin or one of its admins approves them (`corner_access` on the account, asked for at `/billionaires-corner/join`); API routes check it with `requireCornerMember` and pages with `cornerPageUser`, so use those for anything new in the Corner. When a member misses a day their streak goes back to zero, and they write why before their next day opens. The super admin and the Corner's admins can restore or reset one streak or all of them (`verdict` in `tracker_days` and `streak_resets` in `trackers`, rules in `streakBefore` in `src/lib/habits.ts`). Everyone's streak started again on `STREAKS_FROM`. Other admins see none of it, so they can't make password links for members of the Corner. `src/lib/patterns.ts` studies each member's last four weeks and suggests a day that fits them; it works from fixed rules, so no record leaves the site. `src/server/corner.ts` decides what each role gets; `WHO_CAN_SEE` in `src/lib/corner.ts` is what members are told, so change both together.

People delete their own account on `/profile` with their password, and admins delete others in `/admin-users`. `src/server/accounts.ts` lists what goes with an account: add any new collection that keeps members' records there.

## The video maker

`/media#video` turns pictures, clips of the messages and a song into an MP4. The browser does all of it, so nothing is uploaded or stored: `src/lib/film.ts` lays the scenes out on the bars of the song, `filmDraw.ts` draws a frame at any second, `filmSound.ts` mixes the voices and the song, and `filmExport.ts` writes the file with Mediabunny. The server only cuts the clips (`/api/media/voice`) and has Gemini write down what is said in them (`/api/media/voice/words`), and fetches a song from a pasted link (`/api/media/song`) without keeping it. `src/server/publicFetch.ts` makes sure that such a link only reaches the open internet. The songs in `public/audio/songs` are original and come from `design/songs/make.py`; `SONGS` in `film.ts` holds the tempo and length of each.

The song generator also works in the browser and needs no paid service. `src/lib/compose.ts` writes a song from a feeling and a seed, `songMix.ts` plays it with the recorded instruments in `public/audio/band`, and `songMaker.ts` adds the hall and saves it. `design/songs/band.py` records the instruments that `src/lib/band.ts` lists; run it again after a change to that list.

## Alerts to the ministry

A contact message, a question or a gift is emailed to `SUPER_ADMIN_EMAIL`, or to `GMAIL_USER` when that is empty, at most 40 times a day (`src/server/alerts.ts`). Admins read messages and check gifts at `/admin-inbox`. The first answer to a question is emailed to the person who asked. `/privacy` tells people what the site keeps and who can see it, so change `src/views/PrivacyTerms.tsx` whenever that changes.

## Messages in the Corner

The super admin and the admins of the Corner write to one person or to everyone in it (`corner_messages`, `src/server/cornerMessages.ts`). People read them at `/billionaires-corner/from-your-leaders`; only a message to one person is also emailed. Admins see what they sent, and the super admin sees what every leader sent. On the site, people in the Corner are called billionaires, not members.

## Reading challenges

The leaders of the Corner set Bible reading for everyone on `/billionaires-corner/members` (`corner_challenges`). Nothing runs on the day itself: `listPlans` gives each person their own plan the next time their plans are read, and a new one each month for a monthly challenge. Members can't change these plans, and follow them beside their own. `src/data/chronological.ts` holds the chronological order.

## Seasons

The super admin sets season dates on `/billionaires-corner/members` (`corner_seasons`). Nothing runs on the day itself: `src/lib/habits.ts` stops counting a streak at the start of the season, so earlier records stay and are shown as past seasons. A new season also opens a day that was closed after a missed one.

## The learning manual

Admins turn teachings into chapters at `/admin-manual`, and members of the Corner read them at `/billionaires-corner/manual`. `transcripts` holds what software heard in a recording; a chapter in `manual_chapters` starts from it and keeps its own corrected copy, so people must read a text before members do. In each subject (`SUBJECTS` in `src/lib/manual.ts`) the next chapter opens when the member's report on the one before is written. Never put a transcript in this repository: it is public, and the recordings name members.

## Letters

Admins turn any letter into a YBFI letter at `/admin-letters`. Letters are never stored; only the contact details at the foot are, in the `settings` collection. `src/lib/letterDesign.ts` holds the sizes and colours that the PDF and the Word file share. The top of the page is a picture, `public/letter/header.png`, made from `design/letter-header.html`. The Archivo files in `public/letter` have extra joined glyphs for Yoruba letters with both a dot and an accent.
