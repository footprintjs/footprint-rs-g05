# Native Rust release checks

This test branch contains the tracked [Rust package](https://github.com/footprintjs/footprint-rust/commit/4ece048abf5676c449bbfbacc41c81ec0602a89b) and [shared contract](https://github.com/footprintjs/footprint-spec/commit/4f6fe84b09574459ac0663039d5722a0d3701e78). The source repositories are authoritative.

The six jobs test two Rust versions on macOS, Windows and Linux. The base comparison uses the published JavaScript dependencies from the spec lockfile. The only extra spec file is the test adapter [g05-extra.test.mjs](footprint-spec/runners/typescript/g05-extra.test.mjs). It checks 13 more Rust cancellation, fork, refusal and history cases with two readers. JavaScript and Swift results for these additional cases are reported separately. This branch has no release steps.
