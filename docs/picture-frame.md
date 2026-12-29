# Picture frame

## Bloomin8 scheduled pull

Set these in the **Schedule pull…** dialog on `/picture-frame`:

- **Upstream URL:** `https://<loom-widgets-host>/picture-frame` (use an address the frame can reach, not `localhost`)
- **Token:** the value of `EINK_PULL_ACCESS_TOKEN` in the running app's environment

The app serves the pull at `GET /picture-frame/eink_pull` and reads the token from the `X-Access-Token` header. The route skips sign-in, so the token is its only protection. Use a long random value, such as the output of `openssl rand -hex 32`.

The URL above assumes the frame appends `/eink_pull` to the upstream URL. This has not been confirmed against Bloomin8 documentation or a real pull.

To check it, look for `Eink pull received:` in the server's debug logs after the next pull time. A 401 means the token doesn't match.
