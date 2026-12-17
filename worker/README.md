# Request list (Worker)

Cloudflare Worker + KV. The forms post here, and `/admin/` on the site shows the requests.
The password is a Worker secret, never in this repo. Test with `npm test`.

## Deploy (once)
```
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create REQUESTS     # copy the id it prints into ../wrangler.toml
npx wrangler secret put ADMIN_PASSWORD        # type a long random password when asked
npm run deploy                                # or just push to GitHub: Cloudflare builds ../wrangler.toml
```
The Worker serves the website and the API on the same address, so nothing else needs to be set.
