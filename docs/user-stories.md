# CampusClubs: MVP User Stories

One app for one university. Students request, run and join clubs. A university admin approves clubs.
This is the MVP build spec. The schema derived from it is in [data-model.md](data-model.md).

## Roles
| Role | Kind | Stored on |
|---|---|---|
| University admin | Global | `users.is_platform_admin` |
| Club admin | Per club | `memberships.role = 'admin'` |
| Committee | Per club | `memberships.role = 'committee'` |
| Member | Per club | `memberships.role = 'member'` |

**Rule for every story:** permissions are checked **on the server**, using the user's role *in that club*. Hiding a button is not security.

---

## Accounts

**1. Sign up.** As a visitor, I want to sign up with my name, email and password, so that I have one account for all my clubs.
- Email must be unique; a duplicate shows a clear error
- Password is hashed, never stored as plain text
- Invalid input (bad email, short password) is rejected with a helpful message

**2. Log in / out.** As a user, I want to log in and out, so that only I can act on my account.
- Wrong email or password shows one generic error (don't reveal which one was wrong)
- Logged-out users who open a protected page are sent to the login page

## Clubs

**3. Request a club.** As a user, I want to request a new club with a name and description, so that it can be approved and start recruiting members.
- New club has status `pending`
- Club names are unique
- A pending club is visible only to its requester and the university admin

**4. Approve / reject clubs.** As a university admin, I want to approve or reject pending club requests, so that only official student bodies appear on campus.
- On approval: status becomes `approved` and the requester becomes the club's **admin**
- On rejection: status becomes `rejected`, with an optional reason the requester can see
- Only university admins can do this

**5. Browse and join.** As a user, I want to browse approved clubs and join one, so that I can take part in its events and see its announcements.
- Only `approved` clubs are listed
- Joining instantly creates a membership with role `member`
- You can't join the same club twice; you can leave a club

**6. Manage committee.** As a club admin, I want to promote a member to committee (or demote them), so that they can help me run events.
- Only that club's admin can do this
- An admin of Club A has no power in Club B

**7. Campus overview.** As a university admin, I want to see all clubs and their upcoming events, so that I know what's happening on campus.

## Events

**8. Create / edit events.** As a committee member, I want to create and edit an event with a title, type, date and time, place and capacity, so that members know what's happening and we never overbook the room.
- Club admin and committee only
- Type is a label from a fixed list (Workshop, Talk, Meetup, Social, Other), used for filtering only
- Capacity is a positive whole number; the date can't be in the past

**9. View events.** As a member, I want to see my clubs' upcoming events and their details, so that I can decide which ones to attend.
- Shows spots left (for example "12 / 30")
- Past events are listed separately

**10. RSVP.** As a member, I want to RSVP to an event (and cancel it), so that the committee knows how many people to expect.
- Only members of that club can RSVP; one RSVP per person per event
- When the event is full, RSVP is refused with "Event full", **checked on the server and safe when two people click at the same moment**
- Cancelling frees the spot
- No RSVPs after the event has started

## Announcements

**11. Post announcements.** As a committee member, I want to post an announcement to my club, so that important information doesn't get buried in group chats.
- Club admin and committee only

**12. Read announcements.** As a member, I want to see my clubs' announcements, newest first, so that I don't miss anything important.

## Attendance

**13. Show check-in QR.** As a committee member, I want to display a check-in QR code during an event, so that attendance is recorded without paper sheets.
- The QR code changes every 30 seconds, so a screenshot sent to a friend at home stops working
- Only works during the event's time window

**14. Check in.** As a member, I want to scan the QR code to check in, so that my attendance is recorded in seconds, without a sign-in sheet.
- Must be logged in and a member of the club
- One check-in per person per event
- Committee can see the attendance list

---

## Later (Version 2 roadmap)
- Email notifications for announcements and event reminders (first item after MVP), then push notifications
- Waitlist when an event is full
- Join requests that need approval
- Paid club membership (annual fee, set per club, collected through a payment provider)
- Completion certificates for workshops
- Guest speakers on events
- Club and event stats (weekly / monthly)
- Complaints to the university admin
- University approval for individual events
- Academic-year re-registration of clubs
- Multiple universities (multi-tenancy)
