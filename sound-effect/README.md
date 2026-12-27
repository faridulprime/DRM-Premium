# sound-effect

Alert sounds for DRM– Premium.

- `DRM-Notification-Sound.ogg` (2.3s) — new bell notification, and
  new message while the tab is visible.
- `DRM-Ringtone.ogg` (13.8s) — needs-action notification (pending
  approval/report), and new message while the tab is hidden.
  There is no call feature; no fake call UI.
- `sound-effect.js` — `window.DRMSound.notification()/ringtone()/message()`.
  Plays only after the first user interaction (browser autoplay
  policy), lazy-loads audio, throttles to one play per 3 seconds,
  respects Message sounds + Do Not Disturb settings.

Storage note: the .ogg files are stored base64-encoded because the
GitHub tooling available here cannot push binary files.
`functions/_middleware.js` decodes them at serve time, so
`/sound-effect/DRM-Notification-Sound.ogg` and
`/sound-effect/DRM-Ringtone.ogg` return real `audio/ogg`.
To replace a sound: base64-encode the new .ogg into the same file.
