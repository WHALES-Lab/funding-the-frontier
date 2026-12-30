<p align="center">
  <a href="https://fundingthefrontier.com/"><img src="src/assets/logo-navbar.svg" alt="Funding the Frontier" width="420"></a>
</p>

# Funding the Frontier: Frontend

The frontend of [Funding the Frontier](https://fundingthefrontier.com/) shows the interactive views in the browser. It gets its data from the backend, in the folder `nhb-ftf-backend`.

## Requirements

- Node.js 22 (developed with `v22.18.0`)
- The backend, running at `http://127.0.0.1:5001`; see the README of `nhb-ftf-backend`

## Step 1: Install the packages

```bash
cd nhb-ftf-frontend
npm install
```

## Step 2: Run the frontend

Start the backend first, then:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). The page reloads when you edit the code.

If the backend runs at another address, set it before the start:

```bash
REACT_APP_BASE_URL=http://127.0.0.1:8000/api npm start
```

## Step 3: Build for production

```bash
npm run build
```

This writes the optimized website to the `build` folder. Serve this folder with a web server such as Nginx:

- Send requests that start with `/api` to the backend.
- For every other address that is not a file, return `index.html`, because the pages are handled in the browser.

## Useful commands

| Command | Purpose |
|---|---|
| `npm start` | Runs the website for development |
| `npm run build` | Builds the website for production |
| `npm run lint` | Checks the code style |

## License

*Funding the Frontier* is released under the [GNU Affero General Public License v3.0](../LICENSE) (AGPL-3.0). You may use, change and share the code. If you share a changed version, or let others use it over a network, you must offer them its source code under the same license.
