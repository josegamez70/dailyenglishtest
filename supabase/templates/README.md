# Supabase Auth email templates

A site deploy does not change Supabase Auth settings. Apply these at publish with the Supabase Management API. Do not apply them from a site deploy.

Production has `mailer_autoconfirm=false`, so a new user receives the **Confirm signup** template, not Magic Link. Returning users receive Magic Link.

## Files

| Template | Body | Subject |
|---|---|---|
| Confirm signup | `confirmation.html` | `confirmation.subject.txt` |
| Magic Link | `magic-link.html` | `magic-link.subject.txt` |

Each file uses:

```
{{ if eq .Data.locale "it" }}ITALIAN{{ else }}CURRENT{{ end }}
```

The `else` branch is the current production subject or body, unchanged.

The app sends `options.data.locale` as `it` or `es` on `signInWithOtp`.

## Known limitation

`user_metadata.locale` is set only when the auth user is created. Existing users keep the English templates, even if they later sign in from `/it`. The daily digest can still use `profiles.ui_locale` after that column is applied and saved at onboarding.

## Publish steps

1. Apply `supabase/migrations/20270101_profile_ui_locale.sql`.
2. Update Confirm signup body and subject from the confirmation files.
3. Update Magic Link body and subject from the magic-link files.
4. Send a new signup from `/it` and from `/vocabulary`, and a returning sign-in from both, then check the inbox.
