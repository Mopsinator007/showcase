# Request list (admin)

Cloudflare Worker + KV. Shows every inquiry and discount claim in a searchable table.
The password is a Worker secret, never in this repo.

## Deploy (once)
```
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create REQUESTS     # copy the id it prints into wrangler.toml
npx wrangler secret put ADMIN_PASSWORD        # type the password when asked
npx wrangler deploy                           # prints https://template-requests.<you>.workers.dev
```
Then put that URL into `const API=''` in `index.html` and `apply.html`. The list page lives at /admin/ on the site.
