# Screen Mirroring Project State

## Overview
- **Goal:** Mirror Android phone screen + audio to a Smart TV browser web app with low latency.
- **Future Targets:** Publish Android sender app on Google Play Store; host Smart TV receiver website on a custom domain.
- **Current Phase:** Phase 1 & 2 Setup (Repo & Receiver Foundation)

## Tech Stack
- **Signaling:** Supabase Realtime (Broadcast channels per pairing room)
- **Media Transport:** WebRTC (Peer-to-Peer video + audio stream)
- **NAT Traversal:** STUN + TURN (needed when phone and TV are on different networks)
- **TV Receiver:** HTML, CSS, JavaScript (browser WebRTC + Supabase JS)
- **Android Sender:** Android app using MediaProjection + Foreground Service + WebRTC

## Completed
- [x] Chosen architecture (WebRTC + Supabase Realtime)
- [x] Created GitHub repository structure and `PROJECT_STATE.md`

## In Progress
- [ ] Set up Supabase project and get Project URL + anon key
- [ ] Build Smart TV receiver website (`tv-receiver/`) with 6-digit pairing code and full-screen player

## Pending / Next Steps
- [ ] Add room expiry / cleanup and basic session validation
- [ ] Configure STUN/TURN servers for reliable cross-network connections
- [ ] Build Android sender app (`android-sender/`) with foreground service notification and Stop button
- [ ] Prepare Play Store compliance (permissions, privacy policy, data safety) and custom domain deployment

## Key Notes & Constraints
- Never commit secret/private keys, service_role keys, or keystore passwords to GitHub.
- DRM-protected streaming apps may block screen capture on Android (black video); browser, local videos, and standard apps work normally.
- On a new chat session, paste this `PROJECT_STATE.md` along with the latest code file being edited.
