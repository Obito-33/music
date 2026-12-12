# TysonMusic

A private music home for your circle. Built for independent listening, shared playlists and synchronized listening rooms.

## Current milestone

This commit establishes the web application foundation:
- Responsive React + TypeScript interface
- Music discovery shell, library, favourites and player controls
- Local audio-file preview (files stay in the browser; not uploaded)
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
4. Configure invite-only signup and a server-side invite redemption flow before inviting friends.

The schema is an initial baseline. Review and test every RLS policy before production use; admin operations and invite redemption must run through trusted server-side code or carefully designed SECURITY DEFINER functions.

## Architecture

- **Web:** React, TypeScript, Vite
- **Auth / metadata:** Supabase Auth + PostgreSQL
- **Realtime rooms:** Supabase Realtime with server-authoritative playback state
- **Music service:** Navidrome or another authorized Subsonic-compatible library server
- **Storage:** private object storage or self-hosted storage for audio bytes
- **Android:** Capacitor wrapper after the web player and authentication are stable

## Deployment

The frontend can be deployed to Cloudflare Pages. Build command: `npm run build`; output directory: `dist`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables.

A static frontend deployment does not host the music server. Navidrome and the secure streaming API require an always-on server and protected network access.

## Roadmap

- [x] Initial responsive web UI
- [x] Local audio preview
- [x] Supabase client scaffold
- [x] Initial SQL schema and RLS baseline
- [ ] Supabase project connection and auth flow
- [ ] Invite-only registration and friend management
- [ ] Secure music API + Navidrome integration
- [ ] Shared uploads and moderation
- [ ] Persistent playlists and history
- [ ] Real synchronized listening rooms
- [ ] Admin dashboard
- [ ] Capacitor Android app and background playback
- [ ] Load, security and device testing for 50+ users

## Music rights

Only upload, store and stream recordings you own or have permission to distribute. Public-domain compositions do not automatically make every recording public domain; verify the recording rights too.