# GradPath

GradPath is a student workspace for planning higher studies across countries, institutions, and degree types.

## Run the demo

From this directory:

```powershell
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The demo starts with sample university, program, and application records. Its application dates are illustrative. Changes you make in demo mode persist in this browser.

## Enable accounts and private workspaces

1. Create a Supabase project and run [supabase/schema.sql](supabase/schema.sql) once in its SQL editor.
2. Copy [.env.example](.env.example) to `.env.local` and set the project URL and publishable key. Use the public publishable key for this app.
3. Enable the email/password provider in Supabase Auth. Set the Site URL and allowed redirect URLs to include the origin where GradPath runs.
4. Restart the dev server or rebuild the deployed app. Create an account, confirm the email address if required, and complete the profile.

The Next.js API validates the signed-in user and passes the access token to Supabase. Row-level security and owner-scoped foreign keys keep student records within the account that owns them. The API rejects updates to an older record version.

## MVP scope

Students can edit their profile, add institutions and programs manually, save official URLs as references, search and shortlist their records, compare up to three programs, and track applications with stages, outcomes, checklists, notes, fees, history, and deadlines. The calendar and dashboard read from those tracked deadlines.

The later phases cover document uploads, examinations, finances, broader tasks and reminders, official URL extraction, a shared discovery catalogue, AI, scholarships, immigration, and relocation.

```powershell
npm run typecheck
npm run build
```

## Dashboard artwork

[campus.webp](public/campus.webp) was made with the built-in image generation tool. The prompt was:

> Wide landscape editorial illustration for the right half of a GradPath university planning dashboard banner. A stately classical university library with tall columns and steps, layered rolling hills and cypress foliage, a subtly curved pathway, tiny four-point stars and a warm pale apricot rising sun. Flat screen-print style, soft paper-grain texture, simplified geometric silhouettes. Constrained palette of deep evergreen (#133b2f) background, moss and sage green layers, muted golden apricot accents. Large hero silhouette arranged on the right, fading into fully dark evergreen on the far left. Sophisticated academic editorial, no lettering, no logos, no borders.
