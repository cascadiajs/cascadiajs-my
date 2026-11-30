# Auth0 setup

My CascadiaJS signs people in with an Auth0 **Regular Web Application**. The authorization code flow runs on the server (`netlify/functions/auth.ts`), so the client secret and Auth0's tokens never reach the browser: the SPA only gets an HttpOnly session cookie. This is the same setup as the website sign-in in [cascadiajs-cfp](https://github.com/cascadiajs/cascadiajs-cfp/blob/main/AUTH0.md), minus the MCP/agent parts.

Set up two tenants, or one tenant with two applications:

| Setting | Development | Production |
| --- | --- | --- |
| Application name | `My CascadiaJS (dev)` | `My CascadiaJS` |
| Application type | Regular Web Application | Regular Web Application |
| Allowed Callback URLs | `http://localhost:8888/auth/callback` | `https://<production domain>/auth/callback` |
| Allowed Logout URLs | `http://localhost:8888/` | `https://<production domain>/` |
| Allowed Web Origins | leave empty | leave empty |
| Where the values go | `.env.local` | Netlify environment variables |

Deploy previews have their own URLs. To sign in on a preview, add its callback and logout URLs too, or use a wildcard such as `https://deploy-preview-*--<site name>.netlify.app/auth/callback` (Auth0 allows wildcards in subdomains only).

## 1. Create the application

1. In [manage.auth0.com](https://manage.auth0.com), go to **Applications → Applications → Create Application**.
2. Pick **Regular Web Applications** and create it. Skip the quickstart.
3. On **Settings**, fill in the URLs from the table and click **Save**.
4. Keep **Credentials → Authentication Method** as **Client Secret (Post)** and **Advanced Settings → Grant Types → Authorization Code** on.
5. On **Connections**, turn on the sign-in methods you want. The app requires a **verified email**: with a database (username/password) connection, people must verify their email before signing in works. Passwordless email (as in cascadiajs-cfp) or Google always provide one.

## 2. Connect the app

Copy the tenant **Domain**, **Client ID** and **Client Secret** from the application's Settings tab.

**Development:** copy `.env.example` to `.env.local` and fill it in:

```
AUTH0_DOMAIN=<tenant>.us.auth0.com
AUTH0_CLIENT_ID=<Client ID>
AUTH0_CLIENT_SECRET=<Client Secret>
SESSION_SECRET=<output of: openssl rand -base64 32>
```

Then restart `npm run dev`.

**Production:** add the same four variables in Netlify under **Site configuration → Environment variables**, with the production values and a new `SESSION_SECRET`. Mark `AUTH0_CLIENT_SECRET` and `SESSION_SECRET` as secret, then redeploy.

## Troubleshooting

| What you see | Likely cause |
| --- | --- |
| "Sign-in isn't configured on this server yet" | One of the four variables is missing |
| Auth0 says the callback URL isn't allowed | Allowed Callback URLs doesn't include this site's `/auth/callback` |
| Back on the home page with "Signing in didn't work"; the log says the token exchange failed | Wrong client secret, or the application isn't a Regular Web Application |
| Same message; the log says the ID token has no verified email | The person's email isn't verified, or the connection doesn't provide one |
| Auth0 says the logout URL isn't allowed | Allowed Logout URLs doesn't include this site's `/` |
