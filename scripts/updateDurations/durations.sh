#!/bin/bash
set -euxo pipefail

cd /home/j/scripts/photoServer
tsx ./scripts/updateDurations/runUpdateDbWithDurations.ts
