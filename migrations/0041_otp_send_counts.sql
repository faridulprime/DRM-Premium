-- 0041_otp_send_counts: per-email daily OTP send counter
-- (2026-12-26). Owner rules: resend every 30 seconds, each code
-- valid 10 minutes, at most 50 codes per email per day for
-- registration and password reset. API also creates lazily.
CREATE TABLE IF NOT EXISTS otp_send_counts(
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  day INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(email,kind,day)
);
