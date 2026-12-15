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

### Recover on a new device

After the first successful save, show **Round saved** with an optional **Save recovery code** action. The golfer can keep playing immediately. Keep the action available in settings. A recovery code works without an email address or password. A golfer can also choose to add a supported sign-in method for recovery.

On another device, show **Link a device** and **Use recovery code** under **Find my rounds**. The golfer enters the code and taps **Restore My Rounds**. Restore the same golfer record and show **Rounds restored**. If the golfer started from a shared Marker link, return directly to that round preview with the restored record selected.

A golfer with neither a linked device nor a saved recovery method cannot restore access on their own. A name, last course, approximate round date, or frequent course may help locate a record during support, but those details do not prove ownership.

## Public groups and rankings

Public groups adopt the same guest model. From **Public Groups**, open a group and tap **Join and Play**. Anyone can join immediately with a public display name, without an invitation, join code, registration, or advance approval. Show how the name will appear before joining. Personal play can stay unnamed. Private groups continue to use their invitation flow.

A ranking row belongs to one golfer ID within the group. If a name is already in use in that group, ask the new member to choose a distinct display name. For example, the ranking can show **Willy R.** with a Scorecard index of **18.0**. Guests follow the same ranking eligibility rules as other golfers. Private rounds and account identifiers stay private. A rename or a second device updates the same row.

## Bring a guest round over from The Marker

The Marker supports up to four players on one card. Manually entered guests start with a name on the card. The name does not establish which Scorecard golfer owns the round, even if a public-group name matches.

1. When the card is finished, the scorer can select **Share guest rounds**. The Marker offers a separate **Save to The Scorecard** link for each guest's round. If all four players are guests, there can be four links.
2. The scorer sends each player their own link through WhatsApp, Messages, email, or the device share menu. The link previews the player's name on the card, course, date, and score. Viewing the preview creates no golfer profile.
3. If The Scorecard can identify the golfer from an active session, show **Save to My Rounds** and which golfer record will receive the score. If the session is unfamiliar, show **Find my rounds** first, with **Link a device** and **Use recovery code** as the guest options. The golfer can also open the original link on their usual device or use a sign-in they previously linked. Keep the round available through the original link while they connect, and let them review it again before saving.
4. The unfamiliar-device screen also offers **I'm new to The Scorecard**. This shows the confirmation **Start a new round history?** with **Create & save** and **Back**. **Create & save** creates a guest profile and saves the round together. Viewing, connecting, or leaving the page creates no golfer profile. The app cannot infer an existing golfer from the name on the card. A returning golfer needs access to a linked device or a previously set up recovery method to reopen their existing record.
5. The round goes into **My Rounds**. The golfer can join a public group separately, with the same guest record and without an invitation. Sharing or claiming a score does not automatically publish it to a group.

The server validates the card data and the claim, uses the card ID and a stable player ID within that card to prevent duplicate posting, and lets each claim be used for only that player's round. A repeated claim by the same golfer returns the saved round. A claim already used by someone else needs a correction process before another golfer can save it. Keep the existing signed-in posting flow for players already linked to a Scorecard golfer. A later enhancement could let a guest choose to link their Scorecard record before a round, so repeat players can skip the end-of-round claim step.

## Screen copy and steps

| Situation | What the golfer sees |
| --- | --- |
| Shared round on a recognized device | Preview and **Save to My Rounds**. One tap to save. |
| Shared round on an unfamiliar device | Preview, **Find my rounds**, and **I'm new to The Scorecard**. |
| First-time guest on a shared link | **I'm new to The Scorecard** → **Create & save**. |
| Recovery after the first save | **Round saved** with optional **Save recovery code**. |
| Restore a guest record | **Find my rounds** → **Use recovery code** → enter the code and tap **Restore My Rounds**. |

Keep the score preview visible while the golfer chooses what to do. Show the first-time or returning choice only when the current session does not identify the golfer. Keep device linking, recovery, and group joining out of the normal save flow.

## Firebase design considerations

- Reuse the existing golfer, round, handicap, and group-membership logic. Check how existing invite-based guests and roster entries are represented before deciding how to link them to the new entry point.
- Enforce access, device pairing, group membership, and ranking eligibility through server checks and Firestore rules. Pairing and recovery code attempts should be rate-limited. Use a short-lived, single-use pairing code and store only a protected verifier for a recovery code. Replace a recovery code after successful use. Treat names as display text and grant access through authenticated device or account relationships.
- Preserve guest accounts and data with saved rounds through Firebase and Scorecard cleanup policies. Verify those policies before making a long-term guest storage promise.
- Verify the concept end to end with a first round before sign-up, return on the same device, offline retry, pairing a second device, open public-group entry without an invitation, two guests with similar names in a public group, a four-guest Marker card with separate claims, a round preview that creates no profile, a returning guest opening the link in a new browser and saving to their existing record, first-time guest confirmation, duplicate claim attempts, recovery on a new device with the Marker preview restored, and optional sign-in that preserves round history.
