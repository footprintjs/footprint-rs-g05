# Native Rust checkpoint migration and array merge checks

This test branch contains the tracked [Rust package](https://github.com/footprintjs/footprint-rust/commit/570eca4cbbb46da1bdb89e24cf4918f9ea731164) and [shared contract](https://github.com/footprintjs/footprint-spec/commit/6a7ef88a5f896fe0bdb3e8bebb50b8199468d817). The source repositories are authoritative.

The six jobs test two Rust versions on macOS, Windows and Linux. The base comparison uses the published JavaScript dependencies from the spec lockfile. The only extra spec file is the test adapter [g05-extra.test.mjs](footprint-spec/runners/typescript/g05-extra.test.mjs). It checks 88 JavaScript and Rust array merge observations and 13 more Rust cancellation, fork, refusal and history cases with two readers. JavaScript and Swift results for these additional cases are reported separately. This branch has no release steps.
