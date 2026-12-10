# Data Model

The PostgreSQL schema for CampusClubs, derived from the acceptance criteria in [user-stories.md](user-stories.md).

> Better Auth manages its own user, session and account tables. `users` will be adjusted to fit its schema during auth setup.

## Overview

```mermaid
erDiagram
    users ||--o{ memberships : has
    clubs ||--o{ memberships : has
    users ||--o{ clubs : requests
    clubs ||--o{ events : hosts
    clubs ||--o{ announcements : posts
    users |o--o{ announcements : writes
    users ||--o{ rsvps : makes
    events ||--o{ rsvps : receives
    users ||--o{ check_ins : makes
    events ||--o{ check_ins : records
```

| Table | Purpose |
|---|---|
| `users` | Accounts. `is_platform_admin` marks the university admin. |
| `clubs` | Clubs and their approval status. |
| `memberships` | Who belongs to which club, and their role in it. |
| `events` | Events hosted by a club. |
| `rsvps` | A member's intention to attend an event. |
| `check_ins` | Recorded attendance at an event. |
| `announcements` | Posts from a club to its members. |

All primary keys are `uuid`. All timestamps are `timestamptz`.

---

## Tables

### users

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `name` | text | NOT NULL | |
| `email` | text | NOT NULL, UNIQUE | Lowercased before saving |
| `password_hash` | text | NOT NULL | Hashed in application code (bcrypt/argon2) |
| `is_platform_admin` | boolean | NOT NULL, DEFAULT `false` | Global role |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

### clubs

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `name` | text | NOT NULL, UNIQUE | |
| `description` | text | NOT NULL | |
| `status` | enum `pending` · `approved` · `rejected` | NOT NULL, DEFAULT `'pending'` | |
| `requested_by` | uuid | NULL, FK → `users.id` ON DELETE SET NULL | The club outlives its requester's account |
| `rejection_reason` | text | NULL | Optional, visible to the requester |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

### memberships

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `user_id` | uuid | NOT NULL, FK → `users.id` ON DELETE CASCADE | |
| `club_id` | uuid | NOT NULL, FK → `clubs.id` ON DELETE CASCADE | |
| `role` | enum `admin` · `committee` · `member` | NOT NULL, DEFAULT `'member'` | Role is per club |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

- `UNIQUE (user_id, club_id)`: a user joins a club at most once.

### events

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `club_id` | uuid | NOT NULL, FK → `clubs.id` ON DELETE CASCADE | |
| `title` | text | NOT NULL | |
| `type` | enum `workshop` · `talk` · `meetup` · `social` · `other` | NOT NULL | Used for filtering |
| `starts_at` | timestamptz | NOT NULL | |
| `ends_at` | timestamptz | NOT NULL | |
| `place` | text | NOT NULL | |
| `capacity` | integer | NOT NULL, CHECK `capacity > 0` | |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

- `CHECK (ends_at > starts_at)`
- There is no "spots taken" column. It is calculated by counting `rsvps` rows, so it can never drift out of sync.

### rsvps

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `user_id` | uuid | NOT NULL, FK → `users.id` ON DELETE CASCADE | |
| `event_id` | uuid | NOT NULL, FK → `events.id` ON DELETE CASCADE | |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

- `UNIQUE (user_id, event_id)`: one RSVP per person per event.
- `INDEX (event_id)`: for counting RSVPs per event. The unique index starts with `user_id`, so it can't serve this lookup.
- Cancelling an RSVP deletes the row. No `cancelled` flag.
- References `users`, not `memberships`: an FK to `memberships` would only prove that *some* membership exists, not one in the event's club, so the membership check belongs in application code either way.

### check_ins

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `user_id` | uuid | NOT NULL, FK → `users.id` ON DELETE CASCADE | |
| `event_id` | uuid | NOT NULL, FK → `events.id` ON DELETE CASCADE | |
| `checked_in_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

- `UNIQUE (user_id, event_id)`: one check-in per person per event.
- `INDEX (event_id)`: for the committee's attendance list.
- Kept separate from `rsvps`: an RSVP records an *intention* and a check-in records *attendance*. Merging them would block walk-ins, and cancelling an RSVP would erase attendance.
- QR codes are not stored. The server derives each code from a secret and the current 30-second time slot (the TOTP approach), and recomputes it to verify a scan.

### announcements

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `club_id` | uuid | NOT NULL, FK → `clubs.id` ON DELETE CASCADE | |
| `author_id` | uuid | NULL, FK → `users.id` ON DELETE SET NULL | Shown as "Deleted user" when NULL |
| `content` | text | NOT NULL | |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()` | |

- `INDEX (club_id, created_at)`: serves `WHERE club_id = ? ORDER BY created_at DESC`.
- `author_id` is nullable because `ON DELETE SET NULL` requires it.

---

## Rules enforced in application code

Some rules span several tables or depend on the current time, so a database constraint can't express them. They are checked on the server:

| Rule | Why not in the database |
|---|---|
| An event's start date can't be in the past (on create/edit) | A CHECK must hold forever, and "after `now()`" stops being true |
| Only members of the event's club can RSVP or check in | Needs `events` and `memberships`. A CHECK sees only its own row. |
| RSVPs close when the event starts | Time-relative |
| RSVP is refused when the event is full, including simultaneous requests | Needs a count across rows, done inside a transaction |
| Check-in only during the event window, with a valid QR code | Time-relative |
| Role permissions (admin / committee / member) per club | Depends on who is making the request |

## Design principles

- **Every fact lives in one place.** No lists in a single cell, and no stored values that can be calculated (such as counts).
- **Different facts get different tables**, even when the columns look alike (`rsvps` vs `check_ins`).
- **Foreign keys go on the "many" side.** Many-to-many relationships use a join table named after what the relationship means (`memberships`, `rsvps`).
- **ON DELETE follows meaning.** If a child row means nothing without its parent → `CASCADE`. If it is history worth keeping → `RESTRICT`, or `SET NULL` on a nullable column.
- **Enforce what the database can enforce** (PK, FK, UNIQUE, CHECK). Application code alone can't prevent race conditions.
- **CHECK only for rules that are always true** (`capacity > 0`, `ends_at > starts_at`).
- **Timestamps are `timestamptz`.** They store an exact moment (UTC), so comparisons with `now()` are correct whatever the server's time zone.
- **Index for real queries.** Postgres indexes primary keys and UNIQUE constraints automatically, but not foreign keys. A multi-column index helps only lookups that start with its first column.
