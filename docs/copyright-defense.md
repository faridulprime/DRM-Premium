# Copyright Defense Playbook (Owner only)

How DRM– Premium survives fake, deepfake, or competitor-motivated
copyright reports. Public policy: `/dmca`. Designated contact:
`faridulprime@gmail.com`.

The core idea: a report only hurts us if a platform (registrar,
Cloudflare, GitHub, ad network) believes it before we answer. Speed,
preserved evidence, and a calm paper trail win. Panic and deletion
lose — deleting content or code after a complaint can look like an
admission and destroys our own proof.

## 1. When a complaint arrives — first hour

1. **Do not delete anything.** Not the content, not the account, not
   logs. Screenshot first, decide later.
2. Save the full complaint exactly as received: original email file
   (`.eml`), headers included, plus a screenshot of any dashboard
   notice (Cloudflare / GitHub / registrar) showing date and case ID.
3. Note the deadline. Registrar/Cloudflare abuse mails usually give
   24–72 hours. Calendar it immediately.
4. Check the claim against reality (checklist in §2). Is the URL
   real? Is the claimant who they say? Is the work theirs?
5. If the claim is valid: remove/disable only the identified item,
   strike the uploader, reply confirming action. Fast compliance on
   real claims is what keeps platforms trusting us on fake ones.
6. If the claim is fake or mistaken: reply with the template in §4
   the same day, attach evidence, and keep the content up unless the
   platform orders otherwise.

## 2. Fake / deepfake evidence checklist

Work through every line; a fake claim usually fails several.

- [ ] **Sender domain**: does the email come from the real company's
      domain (check full headers, SPF/DKIM), or a lookalike
      (`@warnerbros-legal.com`, free Gmail claiming to be a studio)?
- [ ] **Claimant identity**: search the named person/company. Does
      this rights holder exist? Do they own this work? A real studio
      notice names the work, year, and often a registration number.
- [ ] **The URL**: open it. Does the page exist? Does it contain what
      the complaint says? Fake reports often cite pages we never had,
      or screenshots of a page that never looked like that.
- [ ] **Screenshot forensics**: mismatched fonts, wrong logo, old
      design, impossible dates, misspelled brand ("DRM– Premium"
      wordmark is exact), cropped-out URL bar, inconsistent shadows/
      compression around edited text. Compare against our real page
      side by side and screenshot both.
- [ ] **Timestamps**: does the alleged screenshot predate the content,
      the account, or the design it shows? Our git history and D1
      `created_at` values prove when things actually existed.
- [ ] **Documents**: forged letters have wrong letterheads, no case
      number, generic signatures, or a law firm that does not exist
      at the stated address. Verify the firm independently — never
      via links/phone numbers inside the complaint itself.
- [ ] **Pattern**: same claimant hitting many small sites, demands
      for money to "withdraw" the claim, threats with short
      deadlines, refusal to identify the work. Extortion pattern =
      report it as such.
- [ ] **Our own record**: who uploaded it, when, approval history,
      download-click stats. A competitor's fake claim often targets
      our most popular content — stats prove motive timing.

## 3. Preserve originals, timestamps, hashes

Evidence only counts if it cannot be called edited later.

- Keep originals untouched; work on copies. Store the bundle in two
  places (PC + Google Drive / Telegram saved messages).
- For each key file (complaint, screenshots, exports) record a
  SHA-256 hash and the date/time (Asia/Dhaka) it was captured:
  `certutil -hashfile file SHA256` on Windows,
  `sha256sum file` on Linux. Keep the hash list with the bundle;
  if a file is ever questioned, the hash proves it is unchanged
  since capture.
- Screenshot with the full browser window visible: URL bar, system
  clock, and page together. A cropped image proves nothing.
- Export proof of our side: git commit history (GitHub timestamps
  are third-party), D1 rows for the content/upload, Cloudflare
  analytics for the date in question.
- Never edit, rename-into-confusion, or "clean up" evidence files.
  Add new files; do not modify old ones.

## 4. Response templates

Replace bracketed parts. Keep tone calm, short, factual. Never
insult the claimant, never admit infringement we did not commit,
never offer money.

### 4a. To Cloudflare / registrar / GitHub abuse (fake claim)

> Subject: Response to abuse report [case ID] — drmpremium.bond
>
> Hello,
>
> We received the copyright complaint referenced above and have
> reviewed it. We dispute it for the following reasons:
>
> 1. [The cited URL does not exist / does not contain the claimed
>    material — see attached screenshot dated …]
> 2. [The complainant's identity could not be verified: the notice
>    came from …, not the rights holder's domain, and no proof of
>    ownership was provided.]
> 3. [The attached screenshot is fabricated: it shows …, which has
>    never appeared on our site; our design since … is …]
>
> DRM– Premium publishes a DMCA policy with a designated contact at
> https://drmpremium.bond/dmca and acts promptly on valid notices.
> This notice does not meet the requirements of 17 U.S.C. § 512(c)(3)
> [specify missing elements]. We ask that no action be taken against
> our domain/account on the basis of this report. Knowingly false
> claims carry liability under § 512(f), and we have preserved the
> original complaint and headers.
>
> We are happy to act immediately on a complete, verifiable notice.
>
> Faridul Prime, DRM– Premium — faridulprime@gmail.com

### 4b. Counter-notice (our content removed by mistake)

> Subject: Counter-notice under 17 U.S.C. § 512(g) — [URL]
>
> I, [full legal name], state under penalty of perjury that I have a
> good-faith belief the material at [URL], removed on [date], was
> removed as a result of mistake or misidentification because
> [reason: we hold the rights / licence / the claim identifies the
> wrong work / fabricated evidence].
>
> I consent to the jurisdiction of [court for my address / any
> district where the provider may be found] and will accept service
> of process from the original complainant.
>
> Name, address, phone, email, signature, date.

### 4c. To a claimant whose notice is incomplete

> Thank you for your notice. To act on it we need the missing items
> required by our policy at https://drmpremium.bond/dmca:
> [list]. Please resend a complete notice and we will review it
> promptly.

### 4d. Valid claim — confirmation

> Thank you. We have removed/disabled access to [URL] on [date] and
> applied our repeat infringer policy to the uploading account.
> Please contact us if further material is identified.

## 5. Backup strategy (so one report cannot kill us)

- **Domain**: keep registrar account secured (2FA), auto-renew on,
  recovery email current. A second domain ready to point at the same
  Pages project costs little and removes single-point failure.
- **Code**: GitHub `faridulprime/DRM-Premium` is the source of truth;
  keep the local clone auto-pulled. If GitHub ever restricts the
  repo, the local copy redeploys anywhere in minutes.
- **Data**: export D1 regularly (users, videos, links) and keep the
  export off Cloudflare. Content metadata is the business; posters
  and links can be rebuilt, accounts cannot.
- **Audience**: Telegram backup channel https://t.me/DRM_Backup is
  already linked in the sidebar and under download buttons. If the
  domain ever goes down, that channel is how users find the new home.
  Post there first, fix second.
- **Ad accounts**: Adsterra + Monetag both live, so one network
  pausing us does not zero income. Keep payout details current once
  a payment method exists.
- **Evidence folder**: one dated folder per incident, hashed (§3),
  backed up with the D1 exports.

## 6. Standing rules

- Answer every platform abuse mail, even obviously fake ones.
  Silence is treated as guilt by automated systems.
- Never delete evidence, never pay extortion, never argue in public.
- Valid claim → fast removal + strike. Fake claim → same-day dispute
  with evidence. That contrast is our reputation with platforms.
- Review this file after every incident and add what was learned.
