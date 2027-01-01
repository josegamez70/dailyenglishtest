# Supabase Auth email templates

A site deploy does not change Supabase Auth settings. Paste the template yourself.

## Magic link

1. Open the Supabase project dashboard.
2. Go to **Authentication → Email Templates → Magic Link**.
3. Replace the message body with the contents of `supabase/templates/magic-link.html`.
4. Keep the subject you already use, or set it to `Your sign-in link` / the Italian subject is not switched by this file. The body uses Go templates:
   - `{{ if eq .Data.locale "it" }}` shows the Italian text.
   - Any other value, including a missing locale, shows the English text.
5. Save the template.
6. Send a test magic link from `/it` and from `/vocabulary` and check the inbox.

The app sends `options.data.locale` as `it` or `es` on `signInWithOtp`. Existing sessions and templates without `.Data.locale` keep the English branch.

The migration `supabase/migrations/20270101_profile_ui_locale.sql` is separate. Apply it at publish. Do not apply it from this note.
