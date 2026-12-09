# Kushindo OC Optimizer

Personal Torn userscript for analysing faction CPR from TornStats and generating role-based squad recommendations.

## Test build 0.2.3

- Data source: TornStats faction CPR and roster endpoints.
- The optimizer makes no requests to the Torn API.
- The TornStats key is stored locally in Tampermonkey storage and sent only to www.tornstats.com.
- CPR and roster data are cached locally for 24 hours; opening the panel and generating squads uses the cache.
- Manual refresh is available.
- Player names are matched automatically by ID using TornStats' faction roster endpoint.

## Install the OC Optimizer

Install the main userscript:

https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js

## TornStats Coverage Checker

An optional companion userscript compares the visible member list on the Torn faction Members page with the TornStats faction roster.

Install:

https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-tornstats-coverage-checker.user.js

How it works:

- Open your faction's Members roster page on Torn.
- Click **TS CHECK**, then **SCAN FACTION**.
- Members missing from TornStats are listed separately from members who are on TornStats but not verified.
- Player IDs are used for matching; names are display-only.
- The checker reads the faction member links from the page. It makes no Torn API requests.
- TornStats roster data is cached locally for 24 hours. A normal scan uses the cache; **Refresh TornStats data** makes one TornStats request.
- The checker is a companion userscript and has its own local TornStats key setting and cache. Enter the same TornStats key you use in the OC Optimizer.

The checker does not send messages or change any player settings.

## Main optimizer setup

1. Install the main userscript in Tampermonkey.
2. Open Torn and click the Kushindo OC launcher.
3. Open Settings and enter the TornStats API key associated with your TornStats account.
4. Press Refresh CPR.
5. Choose a scenario and press Generate Best Squads.

Do not publish your key or commit it to GitHub.

## Known limitations

- The coverage checker requires the faction Members roster page to be open and the member profile links to be present in the page.
- Scenario roles are inferred from CPR data and the current role catalogue; CPR percentages are not exact difficulty-level or whole-OC success probabilities.
- The optimizer's squad builder remains an evolving baseline.
