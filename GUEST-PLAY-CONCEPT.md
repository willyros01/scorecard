# Guest play without registration

**Status — Concept for review**

Let a golfer open The Scorecard, record a round, and return to their handicap history without creating a registered account. The goal is to make the first round easy and give golfers a reason to come back.

## First round and ongoing guest use

1. Open The Scorecard and tap **Record a Round**. This entry point works without a group invitation, email address, password, or display name.
2. Pick the course and tees, enter the score, and save. Show the score differential when the round has the data needed to calculate it.
3. Open **My Rounds** to see saved scores and the golfer's Scorecard index. Use the existing starting-index behavior and calculate the index from the posted record once it has three qualifying rounds. The Scorecard index is for personal and group play.

Firebase Authentication creates a guest identity in the background when cloud storage is needed. Firestore connects the guest identity to a stable golfer ID and stores each round against that golfer ID. Use the same record when the golfer returns, links a device, changes their display name, or later adds a sign-in method. A saved round should survive a weak connection through the app's offline queue, with a clear status until it syncs.

## More than one device

The first device keeps its guest session. On that device, the golfer taps **Link Another Device** and gets a short-lived, single-use code. They enter the code on the second device and confirm the link on the first device. Both devices then use the same golfer record, rounds, index, and group memberships. If the second device already has its own rounds, surface that before linking and preserve both histories until the golfer decides what to do with them.

A golfer can optionally add a supported sign-in method for recovery and keep the same golfer record. If all linked devices are lost or their guest sessions are cleared, access depends on having set up a recovery method. Explain this when the golfer links a device or opens account settings.

## Public-group rankings

Personal use can stay unnamed. Ask for a **public display name** when the golfer joins a public group, and show how it will appear before they join. For example, the ranking can display **Willy R.** with a Scorecard index of **18.0**.

A ranking row belongs to one golfer ID within the group. If a name is already in use in that group, ask the new member to choose a distinct display name. A group organizer can confirm a golfer's identity when the group's entry policy calls for it. The organizer's confirmation and the public name serve different purposes. Guests follow the same group permissions and ranking eligibility rules as other golfers. Private rounds and account identifiers stay private. A rename or a second device updates the same row.

## Firebase design considerations

- Reuse the existing golfer, round, handicap, and group-membership logic. Check how existing invite-based guests and roster entries are represented before deciding how to link them to the new entry point.
- Enforce access, device pairing, group membership, and ranking eligibility through server checks and Firestore rules. Pairing codes should be rate-limited and consumed only once. Treat names as display text and grant access through authenticated device or account relationships.
- Preserve guest accounts and data with saved rounds through Firebase and Scorecard cleanup policies. Verify those policies before making a long-term guest storage promise.
- Verify the concept end to end with a first round before sign-up, return on the same device, offline retry, pairing a second device, two guests with similar names in a public group, and optional sign-in that preserves round history.
