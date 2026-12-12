# TysonMusic

A private music home for your circle. Built for independent listening, shared playlists and synchronized listening rooms.

## Visual design system

The interface uses a Coolors-inspired Aurora palette: Midnight Navy `#080D18`, Deep Blue `#1C2541`, Tufts Blue `#3C91E6`, Tiffany Teal `#5BC0BE`, and Ice White `#F4F7FB`, with an aqua gradient for primary actions. CSS includes responsive glass surfaces, layered gradients, hover motion, reduced-motion support, and mobile layouts. Keyboard shortcuts: Space (play/pause), Left/Right (previous/next), L (like), `/` (focus search).

Palette exploration and contrast tools: [Coolors](https://coolors.co) · [Coolors contrast checker](https://coolors.co/contrast-checker)

## Current milestone

This commit establishes the web application foundation:
- Responsive React + TypeScript interface
- Music discovery shell, library, favourites and player controls
- Local audio-file preview, plus private cloud upload/playback when Supabase and Phase 4 storage migration are configured
- Initial Supabase client wiring
- Initial PostgreSQL schema with conservative Row Level Security
- Repository layout ready for the secure music API and Android packaging

**Not production streaming yet:** sample tracks are interface placeholders. Live cloud uploads, real multi-user authentication, invite redemption, Navidrome integration, synchronized rooms and Android packaging are not enabled yet.

## Requirements

- Node.js 20+
- npm

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Add your Supabase project URL and public anon/publishable key to `.env` to connect the client. Never put service-role keys, music-server admin credentials or other secrets in Vite environment variables.

## Database setup

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `database/schema.sql`.
4. In Supabase Dashboard > Authentication > Users, create your first owner account.
5. Run `database/phase-2-auth.sql` in SQL Editor.
6. In that migration, uncomment the final admin bootstrap UPDATE and replace `YOUR_OWNER_EMAIL` with your owner email, then run that UPDATE once.
7. Run `database/phase-3-security.sql` to restrict friend-request responses to the recipient.
8. Run `database/phase-4-music-library.sql` to create the private `music-files` bucket, upload/download policies, and public-playlist visibility rules. This step is required for cloud audio uploads.
9. Enable email confirmation if desired. Keep public signups constrained by the database invitation trigger; do not disable that trigger.
10. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the GitHub repository Actions secrets (Settings → Secrets and variables → Actions) so the deployed frontend can connect to Supabase. Never add the service-role key.
11. Sign in to TysonMusic, call the `tysonmusic_create_invitation` RPC as the owner, then share the generated code with friends.

The schema is an initial baseline. Review and test every RLS policy before production use; admin operations and invite redemption must run through trusted server-side code or carefully designed SECURITY DEFINER functions.

## Architecture

- **Web:** React, TypeScript, Vite
- **Auth / metadata:** Supabase Auth + PostgreSQL
- **Realtime rooms:** Supabase Realtime with server-authoritative playback state
- **Music service:** Navidrome or another authorized Subsonic-compatible library server
- **Storage:** private object storage or self-hosted storage for audio bytes
- **Android:** Capacitor wrapper after the web player and authentication are stable

## Deployment

The frontend is deployed to GitHub Pages from the `main` branch using `.github/workflows/deploy.yml`. The Vite base path is `/music/`. The workflow runs `npm install`, `npm run build`, then publishes `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as GitHub Actions repository secrets and map them into the build step when you connect Supabase.

A static frontend deployment does not host the music server. Navidrome and the secure streaming API require an always-on server and protected network access.

## Roadmap

- [x] Initial responsive web UI
- [x] Local audio preview
- [x] Supabase client scaffold
- [x] Initial SQL schema and RLS baseline
- [x] Invite-only signup and profile trigger migration
- [x] Friendship response RLS hardening migration
- [x] GitHub Pages build-and-deploy workflow
- [x] Supabase sign-in / invite registration UI
- [ ] Supabase project connection and live auth verification
- [ ] Invite-only registration and friend management
- [ ] Secure music API + Navidrome integration
- [ ] Shared uploads and moderation
- [x] Persistent playlist creation and private cloud music library (requires Supabase migrations and credentials)
- [ ] Persistent listening history and playlist-track management
- [ ] Real synchronized listening rooms
- [ ] Admin dashboard
- [ ] Capacitor Android app and background playback
- [ ] Load, security and device testing for 50+ users

## Music rights

Only upload, store and stream recordings you own or have permission to distribute. Public-domain compositions do not automatically make every recording public domain; verify the recording rights too.