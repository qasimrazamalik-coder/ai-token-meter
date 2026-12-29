# Contributing

1. Fork the repository and make a branch.
2. Make the change. The project has no dependencies and no build step.
3. Add or update a test, then run `npm test`.
4. Open a pull request that says what changed and why.

**Adding a tool:** add its log folder to `roots` and `discover`, add a reader, and add a made-up log to `test/fixture.mjs`. Say in the pull request which version of the tool you checked.

Never include real logs. They can hold private prompts, code and file paths.
