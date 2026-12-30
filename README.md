# kiwiinit.com

Kiwi Init's page. It says one thing, that Kiwi Init makes software to order, in Portuguese and English. It is static files in `site/`, served by a Cloudflare Worker at kiwiinit.com.

The page is one object: a kiwi slice lit from behind, made of about 28,000 cells. Scrolling moves the same cells into apps and sites, then an automation, then connected systems, and back into the slice.

## Files

- `site/index.html`, `site/styles.css`: the page.
- `site/kiwi.js`: the slice and the drawings it turns into. Plain WebGL2, no libraries, no build step. `slice()`, `screens()`, `automation()` and `systems()` are the four shapes.
- `site/app.js`: the two languages. All the words are in `WORDS` at the top; the Portuguese is also written in `index.html`, so change both. The language comes from `?lang=pt` or `?lang=en`, then the last choice, then the browser.
- `site/poster.jpg`: shown where WebGL isn't available. `site/og.jpg`: the picture in link previews.
- `site/404.html`: what any other path shows.
- `site/_headers`: the security headers. The CSP allows only files from this site, so there are no inline scripts or styles.
- `site/fonts/`: Mona Sans and Paper Mono, both SIL OFL 1.1.
- `wrangler.jsonc`: the Worker: static assets from `site/`, with kiwiinit.com as its custom domain.

## Look at it locally

```sh
python3 -m http.server -d site 8787
```

Then open http://localhost:8787. `npx wrangler@4 dev` does the same with the headers applied.

## Publish

```sh
npx wrangler@4 deploy
```

This needs a login to the Cloudflare account that owns kiwiinit.com (`npx wrangler@4 login`).
