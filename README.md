# Audibility Rehearsal Lab

A local-first machine learning workbench for campus event coordinators who have to decide which audience zones need a repeat speech soundcheck. This is **not** an acoustic safety tool, calibrated sound-level meter, official STI measure, hearing assessment, or accessibility certification. Every zone still needs a real human check.

**Release:** Tested public source release. **[Open the live demo](https://audibility-rehearsal-lab.vercel.app/).**

![Desktop preview](docs/desktop.png)
![Mobile preview](docs/mobile.png)

## Why it exists

Student event crews often record observations on paper, move to the next rehearsal, and lose the context of difficult-to-hear zones. Audibility Rehearsal Lab learns *operator-defined repeat-check priorities* from anonymous measurements across prior sessions. Instead of ranking speakers or identifying listeners, it helps plan a physical walkthrough of the room.

**Audience:** Campus technical clubs, student stage crews, volunteer speech-event coordinators, and educators teaching practical ML.

**Differentiation:** A field desk for human-labelled seat-zone priority, rather than generic sound measurement and monitoring. Related systems are not new: HARMAN discusses data-driven zone optimization using professional sound measurement ([technical overview](https://pro.harman.com/insights/harman-pro/the-science-of-concert-sound-with-systems-tech-dale-west/)); Marmaroli et al. describe acoustic indoor-event classification ([Applied Acoustics, 2023](https://www.sciencedirect.com/science/article/pii/S0003682X22005357)). This project's narrower workflow is manual anonymous zone readings, session-disjoint evaluation, local modeling, and human retesting. A focused search found no exact-name match, not proof of worldwide novelty.

## Workflow

1. Load synthetic practice data or import your own numeric anonymous readings.
2. Train a real six-feature regularized logistic regression in the browser.
3. Audit held-out sessions versus a constant training-prevalence baseline. Compare accuracy, Brier score (lower is better), repeat recall, and confusion counts. The lexically latest quarter of session codes are reserved; use zero-padded sequential session codes if chronological holdout is desired.
4. Enter a zone's measurements using the same relative measurement method. See the model score, strongest learned log-odds contributions, an out-of-observed-range warning, and a human retest recommendation.
5. Walk to the zone and judge actual audibility. Record the label; retrain after changes. Export the updated history or model/evaluation record explicitly.

No microphone capture, audio upload, raw audio storage, speaker/listener identity, remote API, unauthorized processing, PA-control suggestions or automatic adjustment. **Never enter names as codes.** Measurements are manually entered, not captured by the app.

## Data dictionary

| Field | Meaning |
|---|---|
| session, zone | Anonymous codes, 1–32 alphanumeric/underscore/hyphen characters. A unique pair identifies one reading. |
| distance_m | Manual source-to-zone distance, 0–100 m |
| level_dbfs, noise_dbfs | Recorder-relative speech and background levels, -100–0 dBFS. Not calibrated SPL; use consistent equipment and method. |
| clipping_pct | Percentage of clipped samples, 0–100 |
| reverb_proxy | Consistent observer-defined relative reverb proxy, 0–1; not RT60 |
| obstruction | Manual observation, 0/1 |
| retest | Physical listening verdict, 0 (heard clearly), 1 (repeat check needed) |

The app validates CSV (exact header, comma-separated numeric values/codes; no quoted fields), ranges, missing values and unique pairs, 2 MB/5000 row limits. At least five separate sessions, 16 training and 4 test rows, and both training labels required. Saving feedback can replace an existing zone verdict only after confirmation. History is stored locally in browser storage, and clear/replace actions require confirmation. No data leaves the app. Storage is not encrypted and clearing browsing data removes it: export only anonymized history for backups.

## Model and reproducible evaluation

```sh
npm test
npm run build
npm run dev
# Open http://localhost:4178 (or serve dist/ over HTTPS)
```

No npm runtime dependencies or API keys. Node 20+, Python 3 for local static server. For browser QA install Python Playwright and a Chromium browser using standard official setup; optionally pass CHROMIUM_EXECUTABLE to use an existing compatible Chromium executable. Then run npm run test:browser.

The deterministic demo contains 24 fictional sessions × six zones, with synthetic noisy labels. Train-only mean/standard deviation, batch logistic gradient descent (350 iterations, L2 on nonintercept weights, learning rate .2); the fit is recalculated from user data. Hold out six session groups (36 rows) from training 18 groups (108 rows), no overlap of session IDs. Predictive effects are associations, not causes. Scores are not calibrated probabilities in real rooms. The baseline uses training prevalence, a constant 0.5 on the synthetic data; classification threshold is 0.5 for both the model and baseline. Results on checked synthetic data:

| Metric | Learned model | Training-prevalence baseline |
|---|---:|---:|
| Accuracy | 72.2% | 41.7% |
| Brier score | 0.1694 | 0.2500 |
| Repeat recall | 80.0% | 100.0% |

The baseline classifies every held-out row as repeat at the threshold tie, giving higher recall at the cost of false alarms. The learned model's synthetic holdout has TP 12, TN 14, FP 7, FN 3. These numbers do **not** establish field performance, causal audibility relationships or safe listening levels. Obtain consented real-world operator labels across differing rooms/equipment, test on genuinely unseen sessions, and involve sound engineers before adoption. Never reduce/replace physical checks because of a lower score.

## Architecture

![Local model and human feedback architecture](docs/architecture.svg)

Browser UI → strict CSV and form validation → session-group split → training-only scaling → fitted model → held-out audit → zone score → physical human retest → explicit verdict. LocalStorage for anonymous readings. Service worker caches only the application shell. No network integrations. Install through a supporting browser on localhost or HTTPS; physical-device installation and non-Chromium support are unverified.

## Files

- model.mjs: CSV validation, deterministic data, grouped split, fit, prediction and evaluation
- app.mjs: interaction, local persistence, explicit data/evaluation exports
- index.html, styles.css: responsive field-desk interface and guide
- sw.js, manifest and icons: offline app shell and install metadata
- tests/: deterministic Node and actual Playwright Chromium checks
- docs/: screenshots, architecture, verification record
- vercel.json: static production release configuration

## Verification record

12 deterministic model/unit checks and 35 actual Chromium browser checks passed, including CSV import/export, grouped split evidence, current-input inference, feedback invalidation, out-of-range warning, local persistence, offline reload and training, mobile viewport, onboarding, install icons, no page errors or off-origin requests. Production static build passed. Browser test evidence is in docs/browser-checks.json. Actual room validation, physical-device PWA installation, and non-Chromium browsers have not been independently verified. Public production deployment and the synthetic inference workflow were verified on January 1, 2027.

Additional previews: [prediction](docs/prediction.png), [first run](docs/onboarding.png).
