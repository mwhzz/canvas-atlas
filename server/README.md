# Canvas Atlas server

Runs the app for a whole college on one computer. It works on Windows and Linux, needs no internet once installed, and keeps everything in one folder.

## Start it

1. Install [Node.js](https://nodejs.org) 22.13 or newer.
2. In the Canvas Atlas folder, run:

   ```
   node server/server.mjs
   ```

3. Open http://localhost:8080 and enter the setup code shown in the window. You are now the admin.
4. Open **People and codes** and make a join code: one for each batch, and a separate one for each teacher.

## Let others in the college use it

At first only the server computer can open it. To open it to the college network, create `server/config.json` and start the server again:

```json
{ "HOST": "0.0.0.0", "PORT": 8080 }
```

Others then open `http://` followed by the server's address and `:8080`. You may need to allow the port in the firewall.

**Use HTTPS before real accounts are made.** Without it, anyone on the same network could read passwords. There are two ways:

- **You have a certificate:** add `"CERT": "path/to/cert.pem"` and `"CERT_KEY": "path/to/key.pem"`.
- **You already run Nginx, Caddy or IIS:** leave `HOST` as `127.0.0.1`, send requests to port 8080, and add `"TRUST_PROXY": true`. The proxy must pass on the original `Host` header and set `X-Forwarded-Proto` and `X-Forwarded-For`.

## Settings

| Name | Starts as | What it does |
|---|---|---|
| `HOST` | `127.0.0.1` | Who can connect. `0.0.0.0` means the whole network |
| `PORT` | `8080` | Port number |
| `DATA` | `server/data` | Where everything is kept |
| `MAX_FILE_MB` | `500` | Largest single file |
| `USER_SPACE_MB` | `5000` | Space for each person |
| `MAPS` | `../maps` | Folder with the detailed map files |

## Who can do what

| | Student | Teacher | Admin |
|---|---|---|---|
| Publish and edit own work | Yes | Yes | Yes |
| Add topics and departments | | Yes | Yes |
| Verify work, ask for changes | | Yes, not their own | Yes, not their own |
| Make codes, change roles, reset passwords | | | Yes |

## Backups

The server copies its database to `data/backups` once a day and keeps the newest 14. That copy is on the same disk and does not include uploaded files. Stop the server and copy the whole `data` folder to another disk regularly.

To restore, stop the server and put your copy of the `data` folder back.

## Tests

```
node --test server/test.mjs
```
