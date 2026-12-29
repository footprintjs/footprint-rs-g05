# Native Rust release checks

This test branch contains the tracked [Rust package](https://github.com/footprintjs/footprint-rust/commit/3ec5708281329ce126dd4c4497ce818aad58fd1f) and [shared contract](https://github.com/footprintjs/footprint-spec/commit/080f06d9df1ab1079e7bc5d3f29f9d4d934234f6). The source repositories are authoritative.

The six jobs test two Rust versions on macOS, Windows and Linux. The base comparison uses the published JavaScript dependencies from the spec lockfile. The only extra spec file is the test adapter [g05-extra.test.mjs](footprint-spec/runners/typescript/g05-extra.test.mjs). It checks 13 more Rust cancellation, fork, refusal and history cases with two readers. JavaScript and Swift results for these additional cases are reported separately. This branch has no release steps.
