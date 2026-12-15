# Guest play without registration

**Status — Concept for review**

**Target implementation window — Around March 2027**, ahead of the spring golf season. This is a planning target.

Let a golfer open The Scorecard, record a round, and return to their handicap history without creating a registered account. The goal is to make the first round easy and give golfers a reason to come back.

## First round and ongoing guest use

1. Open The Scorecard and tap **Record a Round**. This entry point works without a group invitation, email address, password, or display name.
2. Pick the course and tees, enter the score, and save. Show the score differential when the round has the data needed to calculate it.
3. Open **My Rounds** to see saved scores and the golfer's Scorecard index. Use the existing starting-index behavior and calculate the index from the posted record once it has three qualifying rounds. The Scorecard index is for personal and group play.

Firebase Authentication creates a guest identity in the background when cloud storage is needed. Firestore connects the guest identity to a stable golfer ID and stores each round against that golfer ID. Use the same record when the golfer returns, links a device, changes their display name, or later adds a sign-in method. A saved round should survive a weak connection through the app's offline queue, with a clear status until it syncs.

## More than one device

The first device keeps its guest session. On that device, the golfer taps **Link Another Device** and gets a short-lived, single-use code. They enter the code on the second device and confirm the link on the first device. Both devices then use the same golfer record, rounds, index, and group memberships. If the second device already has its own rounds, surface that before linking and preserve both histories until the golfer decides what to do with them.

### Recover on a new device

After the first successful save, show **Round saved** with an optional **Add recovery email** action. A golfer can skip this and keep playing. Keep recovery settings available under **My Rounds**. To add an email, ask for the address and send a verification link. Activate email recovery only after the golfer verifies the address and it is linked to their existing guest record. This does not require a password or a sign-up form. Keep recovery email private and use it only for access to the golfer's record.

On another device, show these options under **Find my rounds**, in order:

1. **Use my old device** to approve the link from a device that already has the rounds.
2. **Send me a link** to receive a one-time link at a previously verified recovery email.
3. **Use recovery code** as the fallback for golfers who saved a code in settings.

After recovery, show **Rounds restored**. If the golfer started from a shared Marker link, return directly to that round preview with the restored record selected. A golfer with no linked device, verified recovery email, or saved recovery code cannot restore access on their own. A display name, last course, or approximate round date may help support locate a record. Leave city and birthday out of the recovery form and require proof of access before restoring a record.

## Public groups and rankings

Public groups adopt the same guest model. From **Public Groups**, open a group and tap **Join and Play**. Anyone can join immediately with a public display name, without an invitation, join code, registration, or advance approval. Show how the name will appear before joining. Personal play can stay unnamed. Private groups continue to use their invitation flow.

A ranking row belongs to one golfer ID within the group. If a name is already in use in that group, ask the new member to choose a distinct display name. For example, the ranking can show **Willy R.** with a Scorecard index of **18.0**. Guests follow the same ranking eligibility rules as other golfers. Private rounds and account identifiers stay private. A rename or a second device updates the same row.

## Bring a guest round over from The Marker

The Marker supports up to four players on one card. Manually entered guests start with a name on the card. The name does not establish which Scorecard golfer owns the round, even if a public-group name matches.

1. When the card is finished, the scorer can select **Share guest rounds**. The Marker offers a separate **Save to The Scorecard** link for each guest's round. If all four players are guests, there can be four links.
2. The scorer sends each player their own link through WhatsApp, Messages, email, or the device share menu. The link previews the player's name on the card, course, date, and score. Viewing the preview creates no golfer profile.
3. If The Scorecard can identify the golfer from an active session, show **Save to My Rounds** and which golfer record will receive the score. If the session is unfamiliar, show **Find my rounds** first, with device linking, a verified email link, and the recovery code as a fallback. The golfer can also open the original link on their usual device or use a sign-in they previously linked. Keep the round available through the original link while they connect, and let them review it again before saving.
4. The unfamiliar-device screen also offers **I'm new to The Scorecard**. This shows the confirmation **Start a new round history?** with **Create & save** and **Back**. **Create & save** creates a guest profile and saves the round together. Viewing, connecting, or leaving the page creates no golfer profile. The app cannot infer an existing golfer from the name on the card. A returning golfer needs access to a linked device or a previously set up recovery method to reopen their existing record.
5. The round goes into **My Rounds**. The golfer can join a public group separately, with the same guest record and without an invitation. Sharing or claiming a score does not automatically publish it to a group.

The server validates the card data and the claim, uses the card ID and a stable player ID within that card to prevent duplicate posting, and lets each claim be used for only that player's round. A repeated claim by the same golfer returns the saved round. A claim already used by someone else needs a correction process before another golfer can save it. Keep the existing signed-in posting flow for players already linked to a Scorecard golfer. A later enhancement could let a guest choose to link their Scorecard record before a round, so repeat players can skip the end-of-round claim step.

## Handicap summary after posting

Once The Scorecard confirms the post, show **Round posted** and **Your handicap after this round** on the same screen. A guest who opened the Marker link can see the summary in their browser without installing The Scorecard or registering. Use a large type size for the index and a short status line.

| What The Scorecard knows | What the guest sees |
| --- | --- |
| A calculated Scorecard index is available | Current index, previous index when available, and how much it changed. Show **No change** if the index stayed the same. |
| The guest is still building their index | The score differential for this round, how many qualifying rounds are on file, and how many more are needed for the first calculated index. If a starting index is in use, label it **Starting index**. |
| This round does not count toward the index | Keep the current index or progress visible and show a short reason when available. |
| The post is waiting to sync | Show **Waiting to post**. Show the updated summary only after The Scorecard has accepted the round and recalculated the index. |

Include the course, date, score, and round differential when available. Show just the recipient's information. Require the guest session that controls the golfer record before showing any history or previously recorded index. Keep those details out of the unclaimed link preview and public rankings.

## Screen copy and steps

| Situation | What the golfer sees |
| --- | --- |
| Shared round on a recognized device | Preview and **Save to My Rounds**. One tap to save. |
| Guest round successfully posted | **Round posted** and **Your handicap after this round**, viewable in the browser. |
| Shared round on an unfamiliar device | Preview, **Find my rounds**, and **I'm new to The Scorecard**. |
| First-time guest on a shared link | **I'm new to The Scorecard** → **Create & save**. |
| Recovery after the first save | **Round saved** with optional **Add recovery email**. |
| Restore a guest record | **Find my rounds** → **Use my old device**, **Send me a link**, or **Use recovery code**. |

Keep the score preview visible while the golfer chooses what to do. Show the first-time or returning choice only when the current session does not identify the golfer. Keep device linking, recovery, and group joining out of the normal save flow.

## Firebase design considerations

- Reuse the existing golfer, round, handicap, and group-membership logic. Check how existing invite-based guests and roster entries are represented before deciding how to link them to the new entry point.
- Enforce access, device pairing, group membership, and ranking eligibility through server checks and Firestore rules. Rate-limit device pairing and recovery attempts. Use expiring, single-use email links. Give the same response to a recovery request regardless of whether the address has a record. Use a short-lived, single-use pairing code and store only a protected verifier for a recovery code. Replace a recovery code after successful use. Treat names as display text and grant access through authenticated device or account relationships.
- Preserve guest accounts and data with saved rounds through Firebase and Scorecard cleanup policies. Verify those policies before making a long-term guest storage promise.
- Verify the concept end to end with a first round before sign-up, return on the same device, offline retry, pairing a second device, open public-group entry without an invitation, two guests with similar names in a public group, a four-guest Marker card with separate claims, a round preview that creates no profile, a browser-based handicap summary after posting with and without an established index, a returning guest opening the link in a new browser and saving to their existing record, first-time guest confirmation, duplicate claim attempts, email recovery on a new device with the Marker preview restored, recovery code fallback, and recovery that preserves the same round history.
