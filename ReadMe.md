# Nucleus

[![Test Nucleus Package](https://github.com/excom-dev/monorepo/actions/workflows/test.yml/badge.svg)](https://github.com/excom-dev/monorepo/actions/workflows/test.yml)
[![Publish Nucleus Package](https://github.com/excom-dev/monorepo/actions/workflows/publish.yml/badge.svg)](https://github.com/excom-dev/monorepo/actions/workflows/publish.yml)

Click [here](https://github.com/excom-dev/monorepo/pkgs/npm/nucleus) to get to the private Github registry with instructions to use npm packages.


Rush-related files are hidden in editor settings.
    "**/.rush": true,
    "**/rush_logs": true


To run specific packages:
`node common/scripts/install-run-rush.js build --to @excom-dev/nucleus`
Without rebuilding deps
`node common/scripts/install-run-rush.js build --only @excom-dev/nucleus`

run `rebuild` to force