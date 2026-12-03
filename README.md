# Recall Quest

Recall Quest turns an exam syllabus into short, active-recall practice sessions. Students can identify weak concepts, schedule spaced reviews and get feedback on missed answers using the same study material they already need to learn.

[Open Recall Quest](https://recall-quest-71260.web.app) · [Apache License 2.0](LICENSE)

## Try the Interactive Demo

1. Open [Recall Quest](https://recall-quest-71260.web.app) and select **Try Interactive Demo** on the sign-in screen. The two-card sample opens without an account and keeps your saved study progress separate.
2. On the “at least 5” card, select **Ready to Recall Now**, deliberately enter `x > 5`, and select **Verify Recall**. The answer misses the boundary value: “at least 5” includes 5, so the expected answer is `x ≥ 5`.
3. Select **Next Recall Card**, answer `hypotenuse` on the second card, and select **Verify Recall**. Open **View Session Results** to see the **Cognitive Memory Coach** explain the first mistake using local rules.
4. To try Firebase analysis, check the consent box for this request and select **Analyze with on-device preference and cloud fallback**. If Firebase uses the cloud and reports the source, the result displays **Cloud (Firebase reported)**.
5. Select **Try a follow-up**, answer the practice question, then select **Check answer** and **See revision plan**.

## Features and stack

- Exams and syllabus management with local countdowns, progress analytics and SM-2 spaced repetition.
- Typed Code Recall and browser-supported Voice Recall.
- A session Memory Coach using Firebase AI Logic, with a deterministic fallback available immediately. The separate floating Study Assistant uses local rules.
- Guest access, plus optional Supabase email or Google sign-in. Study records live in browser storage per profile.

The app uses React, TypeScript and Vite. Firebase Hosting serves the static build. Firebase AI Logic and reCAPTCHA Enterprise App Check handle generative inference. Supabase Auth handles account sessions. Vitest and Oxlint cover tests and linting.

## Try it as a guest

1. Open the hosted app and select **Explore as Guest without an account**. Complete or skip the onboarding steps.
2. Open **My Exams** and choose **Schedule Your First Exam**. Enter a title, subject and future date, then save. You can reuse an exam created during onboarding.
3. Open the exam’s **Manage Syllabus** panel and add one topic such as “Spaced repetition.” A fresh workspace starts empty and a session requires at least one topic.
4. Go to **Memory Games** and choose **Launch Code Recall Session**. Complete the cards or select **I Don’t Remember (Give Up)** to record a missed answer. Open **View Session Results** to find the **Cognitive Memory Coach**.
5. To test cloud fallback, use a browser without a ready on-device model. Check the consent box and select **Analyze with on-device preference and cloud fallback**. A successful cloud result displays **Cloud (Firebase reported)**. Local-only analysis requires a compatible Chrome installation with the on-device model available.

## Hybrid inference and privacy

The session summary starts with rule-based lessons for up to three cards. Each lesson links the recorded mistake to a correction and a short practice question or retry. Practice answers are checked locally and do not affect session grades, XP or review schedules. Clicking an AI action starts the Firebase client and prepares the device model from a user gesture. **Analyze on this device only** uses `ONLY_ON_DEVICE`. After explicit consent for the current analysis, the hybrid action uses `PREFER_ON_DEVICE`, allowing the SDK to route to the cloud if the local model is unavailable. Hybrid analysis moves on after a brief preparation wait. Local preparation and generation have time limits, and the user can cancel a request. The UI reports the SDK’s actual inference source when available and labels rule-based results separately.

- Exams, syllabi, study history, settings and chats are saved in browser storage. Optional authentication uses Supabase.
- Consent applies to one Memory Coach request. A cloud request may send up to three selected card prompts, expected answers, learner responses, recorded grades and grading reasons to Google Gemini. Use synthetic study content for demonstrations.
- Voice Recall uses browser speech recognition, which may send microphone audio to the browser’s speech provider. Code Recall uses keyboard input.
- **Clear Chat History** clears active conversations and invalidates pending replies. **Reset All Application Data** removes the active profile’s local study records and identifiable backups, including new scoped migration and corruption backups. It keeps the sign-in session, other profiles and older backups whose owner cannot be determined. To remove those older backups too, clear the site’s browser data. That clears all local profiles for the site and signs you out. Downloaded JSON exports are separate files.
- Guest-to-account import is temporarily suspended. Guest records remain available in Guest Mode, where you can export them from Settings. Signing in opens the account’s separate study workspace.

## Local setup

Use Node.js 24.15 or later in the 24 LTS line and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Replace the placeholders in `.env.local` with your own Firebase Web app and Supabase project settings. The template contains the exact variable names. `VITE_SUPABASE_ANON_KEY` accepts the Supabase publishable key. Vite exposes `VITE_*` values to the browser, so keep privileged keys, service-account files and debug tokens out of the environment template and repository. Guest study features work with the template alone. Firebase and Supabase features require their respective project configuration.

### Firebase AI Logic and App Check

1. Create a Firebase project, register a Web app, and enable Firebase AI Logic with the Gemini Developer API backend. Copy the Web config fields into the matching `VITE_FIREBASE_*` variables.
2. Set up a reCAPTCHA Enterprise website key for your deployed hostname, register the Web app in Firebase Console under **App Check**, and set `VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY`. Confirm enforcement for **Firebase AI Logic**.
3. For local development, set `VITE_FIREBASE_APPCHECK_DEBUG=true` in your private `.env.local`, restart Vite, then trigger a consented analysis that reaches cloud inference. Register the SDK-generated console token under **Firebase Console → App Check → Apps → Manage debug tokens** for your Web app. Retry after registration. Keep the token private and the production debug flag off. [Firebase App Check debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)

### Supabase Auth

1. Supply your project URL and publishable key. Enable email sign-in and email confirmations. Configure the Google provider in Supabase and register the Supabase callback URL with Google.
2. Set **Auth → URL Configuration → Site URL** to your deployed app’s origin. Allow the deployed root URL and its `/?auth_flow=recovery` URL. For local testing, also allow `http://localhost:5173/` and `http://localhost:5173/?auth_flow=recovery`. [Supabase redirect URL setup](https://supabase.com/docs/guides/auth/redirect-urls)
3. Use Supabase’s confirmation URL in the recovery email template. From the deployed origin, verify that a fresh recovery link opens the password reset form.

## Checks

```sh
npm run lint
npm test
npm run build
npm audit
npm audit --omit=dev
```

`npm run build` creates a static site in `dist/`. `npm run preview` serves that build locally.

### Interface localization

Settings → Language & Region saves the locale in the current guest or account settings record. The sign-in screen uses the guest preference. English loads with the app, and other catalogs are bundled as separate chunks.

Add interface messages to `src/i18n/locales/en.json` using a feature-prefixed key. Translate the same key in each locale file and retain its named placeholders. Use `{{value, display}}` for interpolated display data and `{{value, percent}}` for percentage points. For pluralized messages, pass a numeric `count` and supply the forms returned by `Intl.PluralRules(locale)`. The catalog tests check key coverage and placeholder parity. The non-English catalogs were drafted by machine translation and still need native-language review.

Translate app-generated labels at the point of display. Pass learner-authored content through directly, including exam titles, notes and answers.

## Known limitations

- **Live cloud inference was verified. Live on-device inference remains unverified.** Chrome reported a stalled model installation, so there is no verified Gemini Nano 4 run. On-device availability depends on Chrome desktop version, device capability and the model download. [Firebase Web hybrid inference setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- Both npm audit views reported four high-severity package entries through `firebase` → Firestore and Firestore Compat → `@grpc/grpc-js` 1.9.16. One underlying high advisory concerns certificate validation in a Node gRPC server. The same dependency has a low advisory about server error details. The static site uses the Firebase App, App Check and AI Logic SDK entry points and runs no Node gRPC server. The advisories remain open in the lockfile. Upgrade to a compatible Firebase release when available and repeat the audit. [Certificate validation advisory](https://github.com/advisories/GHSA-m9gg-hp2v-232j) · [Server error disclosure advisory](https://github.com/advisories/GHSA-f596-whhp-79r4)


## Latest Feature Improvements

- **Interactive Demo:** Experience Recall Quest immediately without registration or exam setup.
- **Cognitive Memory Coach 2.0:** Personalized mistake analysis, corrective teaching, targeted mnemonics, interactive follow-up practice, and revision recommendations.
- **Improved Recall Evaluation:** Consistent grading with protection against incorrect mathematical operators, numbers, and negation.
- **Consistent Progress Tracking:** Unified accuracy, XP, level, and revision calculations.
- **Privacy-Preserving Practice:** Follow-up exercises run locally without modifying historical results.
- **Firebase AI Diagnostics:** Improved error classification and on-device availability detection.
- **Automated Verification:** 110 passing automated tests, successful lint checks, and production builds.

Cloud inference has been verified through actual Firebase AI Logic requests. On-device inference is implemented but remains unverified because Chrome's local model installation has not completed on the development device.

## Project history

Development began on November 14, 2026, during the #BuildHybridAI 2026 hackathon. The project was built with AI-assisted coding and review, including Antigravity and OpenAI Codex.
