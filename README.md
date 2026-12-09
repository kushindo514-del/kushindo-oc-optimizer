# Kushindo OC Optimizer

Personal Torn userscript for analysing faction CPR from TornStats, generating role-based OC plans, and checking TornStats coverage for current faction members.

## Version 0.2.6

- Dashboard: refresh CPR, select OC difficulty levels, and build best-value OC plans.
- **Official faction roster:** fetched from Torn using the same method as Kushindo Strike System: `/faction/16247?selections=basic`.
- **Current-member-only planning:** the optimizer builds its candidate pool exclusively from IDs in the latest official Torn faction roster. Former members are excluded even if their CPR data remains in TornStats.
- Roster data is cached locally for 30 minutes. Refresh CPR forces a fresh official roster lookup.
- If the official roster cannot be loaded or is empty, plan generation is blocked rather than falling back to stale or unverified membership.
- TornStats Coverage compares current official faction members against the TornStats roster and reports verified, unverified, and missing members.
- CPR data remains sourced from TornStats and cached locally for 24 hours.
- The Torn API key and TornStats API key are stored separately in Tampermonkey storage. Each key is sent only to its respective API host.

## Install

Install the userscript:

https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js

## Setup

1. Install the userscript in Tampermonkey.
2. Open Torn and click the Kushindo OC launcher.
3. Open Settings and enter your TornStats API key.
4. Click **Set Torn API Key** and enter a Torn API key with **faction/basic** access.
5. Press **Refresh CPR** to retrieve CPR data and synchronize the official faction roster.
6. Build the OC plan. Only current members of faction **16247** can be assigned.

Do not publish either API key or commit it to GitHub.

## API usage

- One Torn faction API request per roster refresh; the local roster cache lasts 30 minutes.
- TornStats CPR refreshes are separate and retain the 24-hour CPR cache.
- No per-member Torn API requests are made.
