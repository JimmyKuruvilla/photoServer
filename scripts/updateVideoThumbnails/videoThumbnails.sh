#!/bin/bash
set -euxo pipefail

cd /home/j/scripts/photoServer
tsx ./scripts/updateVideoThumbnails/runUpdateDbWithVideoThumbnails.ts
