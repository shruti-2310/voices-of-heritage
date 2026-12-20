# Product Requirements Document (PRD)
## Voices of Heritage – Digital Oral History Platform

| | |
|---|---|
| **Version** | 1.0 (Phase 1) |
| **Status** | Implemented and tested locally; deployment pending |
| **Reference** | UNESCO Intangible Cultural Heritage |

---

## 1. Overview

Voices of Heritage is a web platform for preserving traditional stories, life experiences, cultural practices and historical memories shared orally by elders and community members. Contributors record or upload audio/video stories; admins verify them; the public can then search, filter and listen to the approved archive.

## 2. Problem statement

Traditional oral knowledge is disappearing because of:

- Lack of documentation
- Ageing populations and the loss of elders
- Modern lifestyles reducing intergenerational interaction
- No centralised place to preserve oral histories

Stories, traditions, dialects and lived experiences are being lost permanently.

## 3. Goals

**Primary**
1. Preserve oral traditions and cultural stories digitally.
2. Create one centralised archive of recorded oral histories.
3. Enable intergenerational knowledge transfer.
4. Document diverse regional and cultural narratives.
5. Ensure long-term access to authentic cultural content.

**Secondary:** promote cultural awareness and identity; support research and study; encourage community participation; safeguard intangible cultural heritage.

## 4. Scope

**In scope (Phase 1):** web-based recording and archive platform; audio and video upload; categorisation by region, language and theme; user and admin roles; content moderation and verification.

**Out of scope (Phase 1):** live streaming of interviews; AI transcription/translation; native mobile apps; commercial monetisation.

## 5. Users and roles

| Role | Who | Can do |
|---|---|---|
| **Listener** | General public, students, researchers | Browse, search, filter, play, rate stories |
| **Contributor** | Community members / families recording elders | Everything a listener can, plus record/upload, edit details, track status, delete own stories |
| **Admin** | Archive moderators | Review and approve/reject, manage categories and tags, manage users, see KPIs |

Admin accounts cannot be self-registered; they are created by the seed script.

## 6. User flow

1. User registers or logs in.
2. Contributor records or uploads an oral story.
3. Adds story details and metadata.
4. Confirms narrator consent and submits for review (status: *pending*).
5. Admin listens, checks authenticity/quality/consent, then approves or rejects (rejection needs a written reason).
6. Approved story becomes publicly accessible. Rejected stories return to the contributor with the admin's note.
7. Users explore, listen to and rate stories.

## 7. Functional requirements

### 7.1 Accounts
| ID | Requirement |
|---|---|
| F-01 | Register with name, email, password and role (Contributor or Listener) |
| F-02 | Contributors may add age group (optional), region and language spoken |
| F-03 | Login with email/password; sessions via signed token (7 days) |
| F-04 | Passwords stored hashed; admin role cannot be self-assigned |
| F-05 | Disabled accounts cannot log in |

### 7.2 Story submission
| ID | Requirement |
|---|---|
| F-10 | Upload an audio or video file (max 200 MB) |
| F-11 | Record audio or video directly in the browser, with timer and playback before submitting |
| F-12 | Metadata: title (required), description, region, language, theme, tags |
| F-13 | Narrator details: name and optional age group |
| F-14 | **Consent confirmation is mandatory**; submission is rejected without it |
| F-15 | Only audio/video files are accepted; invalid submissions leave no file behind |
| F-16 | New stories start as *pending* and are not public |

### 7.3 Story management (contributor)
| ID | Requirement |
|---|---|
| F-20 | "My Stories" dashboard with totals and per-story status (pending / published / needs changes) |
| F-21 | See the admin's note on a rejected story |
| F-22 | Edit story details; any edit returns the story to *pending* for re-review |
| F-23 | Delete own story (database record and media file are both removed) |

### 7.4 Archive (public)
| ID | Requirement |
|---|---|
| F-30 | Browse approved stories as cards, paginated |
| F-31 | Search by title, description, narrator, region and tag |
| F-32 | Filter by region, language, theme, format (audio/video) and tag |
| F-33 | Sort by newest, oldest, most popular, top rated |
| F-34 | Story page with player, metadata, narrator, tags, plays/views and rating |
| F-35 | Plays and views are counted (view once per browser session, play once per page load) |
| F-36 | Logged-in users can rate a story 1–5 stars (one rating per user, changeable; not on own story) |

### 7.5 Admin
| ID | Requirement |
|---|---|
| F-40 | Review queue: play media, see metadata and consent status, approve or reject |
| F-41 | Reject requires a reason shown to the contributor |
| F-42 | All-stories list with status filter, unpublish and delete |
| F-43 | Manage categories (regions, languages, themes): add and remove |
| F-44 | Manage tags: add and remove |
| F-45 | Manage users: list with story counts; disable or enable access |
| F-46 | KPI overview (see section 9) |

## 8. Non-functional requirements

| Area | Requirement | How it is met |
|---|---|---|
| Usability | Easy for elderly contributors | 18 px base font, large buttons and inputs, high contrast, visible focus outlines, three-step upload form, plain language |
| Responsive | Mobile, tablet, desktop | Responsive CSS with mobile menu; grids collapse on small screens |
| Security | Secure media storage | Media is served only through `/api/media/:file`, which checks permissions: published = public, pending/rejected = owner and admin only. Filenames are random UUIDs; lookups are by exact stored name (no path traversal). Role checks on every protected API. |
| Performance | Fast playback and search | HTTP Range support (seeking), indexed status/user columns, paginated queries |
| Scalability | Scalable storage architecture | All media access goes through one storage layer (`server/src/storage.js`); moving to S3/Cloudinary means replacing that file only |
| Accessibility | | Labelled form fields, ARIA labels on icon buttons, keyboard-reachable controls |

## 9. Key performance indicators

| KPI | Where shown |
|---|---|
| Number of stories archived | Admin overview, Home page |
| Active contributors (at least one submission) | Admin overview |
| Story engagement (plays, views) | Admin overview, story pages, contributor dashboard |
| Content approval rate (approved ÷ reviewed) | Admin overview |
| User satisfaction score (average star rating, % of ratings 4★+) | Admin overview |

The overview also shows stories by language, region and theme, and the five most popular stories.

## 10. Data requirements

**User:** name, email, password hash, role, age group (optional), region, language, active flag.
**Story:** title, description, media file, media type, region, language, theme, narrator name and age group, consent flag, status, admin note, views, plays, timestamps, owner.
**Supporting:** categories (region/language/theme), tags and story-tag links, ratings (story, user, stars).

## 11. System design

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router, Vite, HTML5/CSS3/JavaScript |
| Backend | Node.js, Express |
| Database | SQLite (built-in `node:sqlite`) |
| Auth | JWT, bcrypt |
| Media | Local `uploads/` via storage layer (multer for upload) |

**Pages (10):** Home · About & Guidelines · Login · Register · Story archive · Story detail · Share a Story (upload/record) · My Stories · Edit story · Admin dashboard (Overview, Review queue, All stories, Categories & tags, Users).

**Main API endpoints**

| Group | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Public | `GET /api/categories`, `GET /api/public-stats`, `GET /api/stories`, `GET /api/stories/:id`, `GET /api/media/:file`, `POST /api/stories/:id/view`, `POST /api/stories/:id/play` |
| Logged in | `POST /api/stories/:id/rate` |
| Contributor | `POST /api/stories`, `GET /api/stories/mine`, `PUT /api/stories/:id`, `DELETE /api/stories/:id` |
| Admin | `GET /api/admin/stats`, `GET /api/admin/stories`, `PATCH /api/admin/stories/:id/review`, `POST/DELETE /api/admin/categories`, `GET/POST/DELETE /api/admin/tags`, `GET /api/admin/users`, `PATCH /api/admin/users/:id` |

**Deviation from the suggested stack:** the brief suggests MongoDB or PostgreSQL. SQLite was chosen for zero-setup local development. The data layer is plain SQL, so moving to PostgreSQL before deployment is straightforward.

## 12. Assumptions and constraints

**Assumptions**
- Contributors have consent from narrators to record and share their stories.
- Internet access is available for uploads.
- Content is culturally sensitive and respectful.

**Constraints**
- Large media storage requirements.
- Moderation is manual in Phase 1.
- Limited multilingual support in Phase 1 (interface is English; stories can be in any language).

## 13. Ethics and consent

- Narrator consent is captured at submission (mandatory checkbox) and shown to the admin during review.
- The About & Guidelines page sets out informed consent, authentic sourcing, respect, privacy and the right to withdraw.
- Admins reject stories that lack authenticity, consent or respectful content.
- Demo data shipped with the project is clearly marked and removable (`npm run seed:demo -- --clear`); only genuine, directly sourced stories should be archived.

## 14. Risks

| Risk | Mitigation |
|---|---|
| Large media files fill storage | 200 MB upload limit; cloud storage planned |
| Inappropriate or inauthentic content | Mandatory manual review before publishing; unpublish/delete available |
| Contributors unfamiliar with technology | Simple three-step form, browser recording, clear guidance page |
| Narrator withdraws consent | Contributors and admins can delete a story, including its file |
| Loss of data | Backups of the database file and `uploads/` folder required once live |

## 15. Testing summary

- API tests covering registration, login, permissions, upload validation, search/filter/sort, moderation, ratings, media access rules and user disabling.
- Browser tests in Edge: all admin tabs, review approve/reject flow, in-browser audio recording and upload, contributor dashboard, listener restrictions, star rating, protected media (pending media plays for owner/admin and is blocked for guests).

## 16. Deployment plan (not yet done)

1. Host the React build on Vercel or Netlify.
2. Host the Express API on Render, Railway or AWS.
3. Move media to S3 or Cloudinary (replace `storage.js`).
4. Move the database to PostgreSQL or a persistent volume; schedule backups.
5. Set a strong `JWT_SECRET`, change the seeded admin password, enable HTTPS and restrict CORS to the live domain.

## 17. Future enhancements

- Automatic transcription and translation
- Mobile app for easier recording
- Multilingual interface
- AI-based story tagging
- Collaboration with cultural institutions
- Forgot-password and email verification
