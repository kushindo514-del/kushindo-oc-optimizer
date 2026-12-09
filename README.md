# Kushindo OC Optimizer

Personal Torn userscript for analysing faction CPR from TornStats, generating role-based OC plans, and checking faction-wide TornStats coverage.

## Version 0.2.5

- Dashboard: refresh CPR, select OC difficulty levels, and build best-value OC plans.
- TornStats Coverage tab: compare the faction's visible Members roster against the TornStats faction roster.
- Coverage categories: verified, on TornStats but unverified, not found, and not sharing CPR rates with the faction.
- CPR sharing is checked by comparing faction member IDs against members with usable CPR data in the optimizer's loaded `/faction/cpr` response. If CPR has not been loaded yet, the checker clearly marks this check as not checked.
- Player IDs are used for matching; names are display-only.
- The coverage checker reuses the optimizer's TornStats API key and the shared 24-hour roster cache whenever the cached roster contains verification data.
- A normal coverage scan uses cached TornStats roster data when available. Refresh roster makes one TornStats request (with a v1 fallback only if v2 fails).
- The checker reads member profile links from the faction Members page. It makes no Torn API requests.
- CPR and roster data are cached locally for 24 hours.
- The TornStats key is stored locally in Tampermonkey storage and sent only to www.tornstats.com.

## Install

Install the userscript:

https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js

## Setup

1. Install the userscript in Tampermonkey.
2. Open Torn and click the Kushindo OC launcher.
3. Open Settings and enter your TornStats API key.
4. Refresh CPR to load faction CPR data.
5. Open the **TornStats Coverage** tab while viewing your faction's Members roster page and press **Scan faction**.
6. Use **Refresh roster** only when you want to force a fresh TornStats roster lookup.

Do not publish your key or commit it to GitHub.

## Known limitations

- Coverage compares the member links currently present in the faction Members page. If Torn paginates or lazily loads the roster, make sure the full member list is displayed before scanning.
- The optimizer's crime role catalogue and squad planning logic are evolving. CPR percentages are not exact difficulty-level or whole-OC success probabilities.
