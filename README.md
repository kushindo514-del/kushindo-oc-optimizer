# Kushindo OC Optimizer

Personal Torn userscript for analysing faction CPR from TornStats and generating role-based squad recommendations.

## Test build 0.1.1

- Data source: TornStats faction CPR endpoint only.
- This script makes no requests to the Torn API.
- The TornStats key is stored locally in Tampermonkey storage and sent only to www.tornstats.com.
- CPR is cached locally for 24 hours; opening the panel and generating squads uses the cache.
- Manual refresh is available.
- Player names are matched automatically by ID using TornStats' faction roster endpoint. CPR and roster names are cached locally for 24 hours.
- The initial generator creates sequential squads using a maximum-weight role assignment for each squad.
- Difficulty-specific success probabilities, checkpoint branches, and staging are not yet implemented.

## Install

After the repository is public, install from:

`https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js`

## Setup

1. Install the userscript in Tampermonkey.
2. Open Torn and click the Kushindo OC launcher.
3. Open Settings and enter the TornStats API key associated with your TornStats account.
4. Press Refresh CPR.
5. Choose a scenario and press Generate Best Squads. Player names should appear automatically when the TornStats roster lookup succeeds.

Do not publish your key or commit it to GitHub.

## Known limitations

- Scenario roles are inferred from the roles present in faction CPR data; this is not yet a validated OC slot database.
- The current sequential squad builder is an initial baseline, not the final faction-wide balanced optimizer.
- CPR role percentages must not be interpreted as exact difficulty-level or whole-OC success probabilities.
