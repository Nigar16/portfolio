# My website

A home page in English, Azerbaijani and Russian, a blog, and an admin page for editing both.

Everything in this folder becomes public. Keep the original CV and other private documents outside it.

Website: <https://nigar.org/>
Admin page: <https://nigar.org/admin/>

## How it is connected

- **Hosting:** GitHub Pages. The settings are at <https://github.com/Nigar16/portfolio/settings/pages>: source "GitHub Actions", custom domain `nigar.org`, "Enforce HTTPS" on.
- **Domain:** `nigar.org` at Cloudflare. Two DNS records, `@` and `www`, both of type CNAME, point to `nigar16.github.io` with the proxy status "DNS only". The domain has to be renewed every year.
- **Your email:** at <https://github.com/settings/emails>, keep "Keep my email addresses private" on.

## Get your key for the admin page (once a year)

The admin page opens with a key from GitHub, called an access token.

1. Open [this prepared form](https://github.com/settings/personal-access-tokens/new?name=Website+editor&contents=write&expires_in=366).
2. Under "Repository access", choose **Only select repositories**, then **portfolio**.
3. Press "Generate token" and copy it. GitHub shows it only once.
4. Open <https://nigar.org/admin/>, press "Sign In Using Access Token" and paste it.

Treat the key like a password: never send it to anyone, and do not sign in on a shared computer. If you lose it, delete it at <https://github.com/settings/personal-access-tokens> and make a new one.

## Edit a text

1. Open the admin page and choose **Website texts**, then a part of the page.
2. Change the text. The languages are side by side; the buttons above each side switch the language.
3. Press **Save**. The website updates in about a minute.

- A translation left empty shows the English text.
- A new job, project or certificate gets a place in all three languages. Fill in the translations too.
- To add teaching or your own products, open "Consulting, research, teaching, products" and add a block.
- Some headings mention numbers, such as "Four projects". Check them when you add something.
- To replace the CV, open "Contact and CV". Upload a version without your phone number and home address.

## Write a post

1. In the admin page choose **Blog**, then **New**.
2. Write the title and the text in one language or in several.
3. Turn on **Show on the site** and press **Save**.

- The Blog link and "Latest posts" appear on the home page with the first published post.
- With "Show on the site" off, the post is a draft. It is not on the website, but its text can be found in the public repository. Do not write anything confidential, even in a draft.
- A post without an English title gets its web address from its title. Do not change that title after you share the link.

## Undo a mistake

Every save is kept. In the repository, open "Commits" to see them all. Claude can bring back any earlier version.

## For developers

- `node build.mjs` writes the site to `dist/`. `node preview.mjs` shows it at <http://localhost:4321/> and rebuilds on every change. There is nothing to install; Node 20 or newer is enough.
- Texts: `content/site/`. Posts: `content/blog/`. Files: `public/uploads/`. Colours and fonts: the first lines of `src/styles.css`.
- The admin page is [Sveltia CMS](https://sveltiacms.app/en/docs), fixed to one version with a checksum in `public/admin/index.html`. Its fields are in `public/admin/config.yml`.
- `.github/workflows/publish.yml` builds and publishes on every push to `main`. If a build fails, the previous version stays online.
