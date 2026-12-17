# Request list (Worker)

Cloudflare Worker + KV. The forms post here, and `/admin/` on the site shows the requests.
The password is a Worker secret, never in this repo. Test with `npm test`.

## Deploy (once)
```
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create REQUESTS     # copy the id it prints into wrangler.toml
npx wrangler secret put ADMIN_PASSWORD        # type a long random password when asked
npx wrangler deploy                           # prints https://<name>.<you>.workers.dev
```
Put that address into `API` in `config.js` (and into `connect-src` in `admin/index.html` if it is not a workers.dev address).
Do not connect this Worker to the GitHub repo in the Cloudflare dashboard: it would deploy the website files over the Worker code.
