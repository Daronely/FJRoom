# Build FJRoom with us

Help someone join their first call, hear a friend more clearly or finish a project together. We welcome design feedback, translations, deployment notes and code. **A short phone test is a useful first contribution.**

[Ask a question](https://github.com/Daronely/FJRoom/discussions/categories/q-a) · [Suggest an idea](https://github.com/Daronely/FJRoom/discussions/categories/ideas) · [Report a bug](https://github.com/Daronely/FJRoom/issues/new/choose) · [Roadmap](docs/roadmap.md)

## Pick a first task

- Try creating a room on a small phone in English and Persian. Tell us the viewport size, font scaling and the first control that is hard to reach.
- Try speech recognition in one browser. Report whether it offers an on-device language pack and whether typed captions work. Leave out actual conversations.
- Install the [cPanel package](https://github.com/Daronely/FJRoom/releases/latest) on a disposable subdomain. Improve any confusing step in [INSTALL.md](INSTALL.md).
- For a larger change, open an idea first. Describe the problem and how a guest would experience your proposal.

## Make a change

1. Fork the repository and create a focused branch from `main`. Follow [Run locally](README.md#run-locally) with PHP 8.4. Keep only `public/` exposed. Work on a temporary database and capture email locally.
2. Edit the named source files under `public/assets/v9/`. On Linux with Node.js 22, gzip and GNU split, run `npm ci --ignore-scripts` then `npm run build` and include the generated changes. Follow the [architecture guide](docs/architecture.md) for API changes.
3. Run the relevant [tests](docs/testing.md). Try 320 px and 390 px phones as well as a desktop in English and Persian. Check both themes and keyboard navigation. For media changes use two sessions and verify the receiving side.
4. Update [history.md](history.md) under the upcoming version and any affected guides. Keep the change focused. Maintainers handle release tags, repository settings and deployment.
5. Open a pull request with the reason, verification results and limitations. Use synthetic names in screenshots. Never include real accounts, private links, logs, credentials or recordings.

By contributing original code you agree to offer it under the project's [MIT license](LICENSE). Identify the source and license of any external material and preserve its notices. Follow our [community guidelines](CODE_OF_CONDUCT.md) and [private reporting process](SECURITY.md).

## به همکاری دعوتت می‌کنیم

برای شروع لازم نیست کد بنویسی. می‌توانی رابط فارسی را با گوشی امتحان کنی، یک ترجمه را روان‌تر کنی یا مراحل نصب را بهبود بدهی. ایده‌ها و پرسش‌هایت را در [گفت‌وگوها](https://github.com/Daronely/FJRoom/discussions) به فارسی بنویس. برای گزارش مشکل، مدل دستگاه، نسخهٔ مرورگر، زبان و مراحل تکرار را بگو. در تصویرها نام و اطلاعات واقعی، لینک دعوت و متن مکالمه را حذف کن. گزارش امنیتی را فقط از مسیر خصوصی بالا بفرست.
