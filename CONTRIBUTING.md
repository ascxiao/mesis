# Contributing

Thanks for helping. This is a small project, so a few things keep it workable.

## Issues

- **Bugs:** say what you did, what you expected and what happened, and attach the `.mockup` file or a screenshot if you can. Mention whether you use the desktop app or the browser version.
- **Ideas:** describe the job you are trying to do (for example "a print shop quoting a team order"), not only the feature.

## Code

1. Open an issue first for anything bigger than a typo, so we can agree on the approach before you spend time on it.
2. Keep changes small and focused. The app has no build step and few dependencies; please don't add one without discussing it.
3. Run `npm test` before you send a pull request. If you change the Rust code, run `rust/build.sh`, which tests it and rebuilds `app/fast.wasm`.
4. Match the style around your change: plain JavaScript modules, short functions, comments that say why.
5. Garment models in `models/out` are generated. Change the scripts in `models/src` and rebuild, rather than editing the `.glb` files.

By sending a contribution you agree that it is licensed under the project's licence, the GNU AGPL version 3 or later.
