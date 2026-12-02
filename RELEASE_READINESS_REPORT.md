# Experimind AI Learning Lab classroom release

Verified on the licensed Windows build PC on 2 December 2026. Open `Open Classroom.cmd` to start the signed application at http://127.0.0.1:8765. The included activation expires on 17 November 2027 at 07:27 UTC.

## December classroom update

The class directory groups ten classes into four learning stages. Each lesson includes a teacher discussion guide and asks learners to explain an observation after experimenting. The computer vision investigation distinguishes image processing from physical sensing and shows distance in canvas pixels.

The signed release passed 85 Python tests. Edge exercised 80 lessons, 240 quiz answers, 19 study-guide links, two desktop sizes and a mobile layout. The browser made zero external requests during the checks. On one core, the server took 5.42 seconds to start and used 59.02 MB idle and 63.66 MB peak, excluding Edge. Median status latency was 1.15 ms across 50 requests, with a maximum of 3.12 ms. The live classroom served the verified frontend after installation.

## Classroom navigation and lesson rebuild

The classroom opens on a class directory. Each class presents eight lessons in order. Search finds lessons by topic or lesson ID. Resources and bench progress are separate destinations. Every lesson uses three focused steps — Read & explore, Interactive lab, and Quick quiz. Simulators load when opened. Quiz feedback stays beside the selected answer. Full-screen celebration effects were removed.

The 80 lesson IDs and grade order are preserved. The corrected Class 7 correlation lab calculates Pearson's coefficient from paired observations and explains when it is undefined. The fairness lab reports selection gaps in percentage points. The Class 8 problem-framing lab includes all four Ws. The model evaluation lab derives precision, recall and F1 from one confusion matrix. The vision trainer waits for photo validation before enabling controls. The [NIST correlation reference](https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/correlat.htm) and [Google classification metrics guide](https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall) inform the calculations.

The page structure and interaction patterns draw on the [IES practice guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1), [PhET design research](https://phet.colorado.edu/en/research) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/). The classroom's AI and computing topics were reviewed against the [CBSE Computational Thinking and AI curriculum](https://cbseacademic.nic.in/ct-ai.html). Formal board approval, classroom observation with students, physical webcam compatibility and full accessibility conformance have yet to be evaluated.

The full Python suite passed 85 tests with zero failures or skips, including the hardware license checks. Edge opened all 80 lessons and checked 240 quiz answers. At 1280 × 720 and 1366 × 768, it exercised all 48 Class 3–8 labs and 96 guided challenges. At 390 px, it verified the lesson flow and stacked quiz choices. No external HTTP requests occurred during the browser run.

On one CPU core, the signed server started in 5,046 ms and used 59.13 MB idle and 63.07 MB peak, excluding Edge. Across 50 local status requests, median latency was 1.66 ms and maximum latency was 10.29 ms. These figures are from the build PC and measure the status endpoint. Physical low-spec PCs have yet to be tested.

The installed release booted with a valid hardware license on port 8765. The builder compared each served browser asset with its source before signing. The installed bundle occupies 54,819,064 bytes. Its Ed25519 signature and all 1,337 payload hashes were independently verified. Manifest SHA-256 is `61448299f6fbde3fb6fb2b31029384f70c61cfe2296b7a5a08cfe56ab892de58`.

## Previous signed classroom release, 19 November 2026

All 80 lessons include a worked example, an independent practice prompt, and a scaffolded hint. The offline coach retrieves explanations from the current lesson and gives lesson-specific hints and practice prompts. Bench profiles on a shared PC separate lab practice from quiz results and have printable progress reports. Anyone using the same browser can switch profiles. This is a classroom convenience without account authentication.

The instructional design draws on the [IES practice guide on instruction and study](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf) and the [Education Endowment Foundation feedback guidance](https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/feedback). The keyboard, focus and status improvements draw on [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

The full Python suite passed 85 tests with zero failures and zero skips. Headless Microsoft Edge opened all 80 lessons, exercised the 48 Class 3–8 labs and their 96 guided challenges at both 1280 × 720 and 1366 × 768, and verified option-level feedback, quiz focus, bench separation, progress reload, the offline coach, and the revised neuron lab. The browser recorded zero external HTTP requests, failed responses, console errors or uncaught exceptions in these flows.

The signed installed release contains 1,317 payload files and occupies 54,822,203 bytes. The production Ed25519 public key verified the manifest signature and all SHA-256 hashes. Manifest SHA-256 is `6235c63788216ef4f2e6fad41c6499ddffd502beafcc1b2a46e878a7355566cd`. The installed binary reached licensed HTTP readiness on port 8765.

For the signed candidate on one CPU core, startup was 5,094 ms. The FastAPI server used 62.11 MB idle and 65.86 MB peak during the browser run, excluding Edge. Across 50 local status requests, median latency was 1.11 ms and maximum latency was 6.31 ms. These are build-PC measurements. Classroom observation with students, a full accessibility conformance audit, and physical low-spec PC testing remain unverified.

## Previous signed Class 3–8 release, 17 November 2026

The installed Class 3–8 release contains 1,317 payload files. The production Ed25519 public key verified the final manifest signature and every file matched the SHA-256 inventory. Manifest SHA-256 is `de91d5af361f27c4ce9367561abe2d0566f1fdad8f8969f18fe39efa6c267e4b`. The bundle occupies 54,769,467 bytes. The licensed server on port 8765 served the installed playground asset byte-for-byte.

All 80 lesson IDs retain their order. The 32 LKG through Class 2 records and their four grade records matched the previous installed release. The 48 revised lessons have 144 questions and 432 option-specific feedback entries. Each lesson has two guided challenges. The project-cycle reference used for Class 8 was the [CBSE AI facilitators’ handbook](https://cbseacademic.nic.in/web_material/Curriculum26/publication/middle/AI_Facilitators_Handbook_VIII.pdf).

Headless Microsoft Edge exercised the signed executable at 100% zoom at 1280 × 720 and 1366 × 768. At each size the harness completed 96 challenges, exercised every option of all 144 questions, compared the rendered feedback with the curriculum, checked three-choice row alignment and horizontal overflow, and tested painting, thresholding and horizontal edge filtering. It also visited the younger lessons, checked six main screens and 19 chapter links, and detected zero external HTTP requests, failed HTTP responses, console errors or uncaught exceptions. The Python suite passed 84 tests with zero skips, including the copied-machine lock.

On one CPU core the verified server reached licensed HTTP readiness in 5,980 ms. Its working set was 61.15 MB idle and 65.30 MB peak during the browser run, excluding Edge. Across 50 status requests median latency was 2.14 ms and maximum latency was 9.03 ms.

## Historical measurements before the six-screen redesign

| Measurement | Previous release | Rebuilt release |
| --- | ---: | ---: |
| Signed bundle, including manifest | 54,563,643 bytes | 54,778,683 bytes |
| Startup to licensed HTTP status | 4,747–5,661 ms | 5,556 ms |
| Idle server working set | 60.43–61.53 MB | 61.51 MB |
| Peak server working set | 64.67–66.49 MB | 65.11 MB |
| Median licensed status request | 1.02–1.32 ms | 1.15 ms |
| Full pytest suite | 82 passed | 83 passed, 0 failed, 0 skipped |

The rebuilt column records one fresh single-core launch from the final directory. Edge and hardware-probe subprocesses are excluded from server memory. The 50 status requests peaked at 9.79 ms. A separate candidate run reached 66.31 MB peak and took 9.31 seconds to start.

## Earlier release verification

- Edge at 1265 × 712 verified one navbar row, a hero within 140 px, and a lesson link above the fold. It opened 80 lesson views and 80 fullscreen simulators, submitted all 240 correct choices and checked mastery. There were zero uncaught page exceptions, HTTP error responses or external HTTP requests on the tested paths.
- The Class 7 classifier started at 0 / 3. The exam query produced EXAM_SCHEDULE_QUERY, an 11% match margin, and the entities Class 7, Science and Friday. The margin measures the difference between the two leading intent scores.
- Emoji Mimic stayed at zero without a camera or photo. A calibrated neutral, target and fresh test image produced one match. The trainer started empty with three zero vote shares, rejected a blank image, learned two patterned images and recognized the first when it was reintroduced.
- All five software launch buttons opened local interactive views. The quiz check saved a wrong choice, replaced it with a correct choice and recovered matching feedback after reloading Edge. SQLite stores Windows DPAPI-protected progress payloads tied to the active fingerprint. The tutor test retrieved the active lesson's explanation.
- Copy protection was exercised by presenting a valid signed grant to a different simulated hardware identity. Homepage, content, progress and tutor returned HTTP 451. The signature on the final manifest and all 1,317 payload hashes were checked after installation. Manifest SHA-256 is `ea1ceedf43f608164ca383ceb6aed66831c9b832ae971b87cb727fedec22fdc7`.

The vision test used local image uploads. Physical webcam compatibility, classroom lighting and performance on a physical 2 GB school PC remain unmeasured. Wrong-choice feedback combines the chosen option with the correct concept and the question's explanation. The browser run opened each simulator and tool, without exhausting every possible game state.

## Original Repository Blueprint (From Git History)

The preserved Git checkout is under `DELIVERY/Experimind_AI_Learning_Lab`. Its 19 reachable commits run from `f1b5dc2` to `5fec32e`. The remote belongs to samartha-hm and the commits display the author name Experimind Labs. Reconstruction used the final v5.0.0 tree. [Original source revision](https://github.com/samartha-hm/ExperimindLabs_AI_Learning_Lab/tree/5fec32e96caa8baa203ec6e70b74c3d04499dd16)

- **Purpose and navigation.** A browser-based AI classroom with five destinations from the home page — educational games, free software, tutorial videos and resources, CBSE book references, and a webcam arcade. The home page offers curriculum search. Grade pages lead to split lesson/simulator views and fullscreen games.
- **Curriculum.** LKG, UKG and Classes 1 through 8 each contain eight ordered lessons. Each lesson includes its grade, concepts, alignment notes, discussion guide, hands-on challenge, simulator configuration and three explained questions. All 80 IDs, titles, grade memberships, grade records, ordering and engine assignments were compared with the pinned revision.
- **Ten shared engines.** Pattern and sequence sorting, spatial/mouse discovery, robot paths and mazes, input/process/output and Boolean logic, block coding and coordinates, data/search/classification, decision trees and language processing, neural networks, image convolution, and IoT/AI ethics.
- **Resources and implementation.** The original ships static HTML, CSS and JavaScript, browser audio and camera games, offline software exercises, and Windows deployment scripts. Its teacher-facing material is embedded in the lessons and reference library. Git history contains no separate teacher/admin service or student records backend. The original eight-game browser webcam arcade remains available.

