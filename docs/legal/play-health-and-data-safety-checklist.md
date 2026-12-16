# Google Play Health declaration + Data safety checklist (M9)

> Complete in Play Console before closed testing. Draft answers below —
> verify against the final build and counsel-reviewed privacy policy.

## Health apps declaration
- [ ] Declare Shapeward as a **Health & Fitness / nutrition** app.
- [ ] Confirm: general wellness only, no diagnosis/treatment claims.
- [ ] Confirm: no medical-device functionality.
- [ ] Eating-disorder safeguards present (calorie floors, healthy-range
      goals, unsafe-pace blocking, supportive copy).

## Data safety form (draft answers)
| Data type | Collected | Shared | Purpose | Optional? |
| --- | --- | --- | --- | --- |
| Email address | Yes | No | Account management | Required |
| Health info (weight, height, diet) | Yes | No* | App functionality | Required |
| Photos (food/menu) | Yes, transient | AI processor* | App functionality | Optional |
| Food log text | Yes | AI processor* | App functionality | Optional |
| Purchase history | Yes | RevenueCat/Google | App functionality | Optional |
| App interactions (analytics) | Only if opted in | [provider] | Analytics | Optional |

\* Processor sharing for AI analysis must be declared per Play rules at
submission time.

- [ ] Data encrypted in transit: **Yes** (HTTPS/TLS everywhere).
- [ ] Users can request deletion: **Yes** (in-app + web URL).
- [ ] Data deletion URL live: [to create — required].
- [ ] Privacy policy URL live: [to publish after counsel review].
- [ ] Account creation method declared (email/password via Supabase).
- [ ] Target audience 18+; content rating questionnaire completed.
- [ ] Ads: **No ads**. No advertising ID use.
- [ ] Permissions justified: camera (food/menu photos), notifications
      (reminders), photos (optional upload). No location, contacts, mic
      recording (mic icon is visual only in v1).
