# Aliquot Sequence Explorer

An interactive static web application for exploring **aliquot sequences** — sequences formed by repeatedly summing the proper divisors of each term:

$$n_{k+1} = s(n_k) = \sigma(n_k) - n_k$$

Built with zero external runtime dependencies (pure HTML, CSS, and ES Modules), ready to deploy directly to **GitHub Pages**.

## Features

- **Exact `BigInt` Arithmetic**: Uses deterministic Miller–Rabin primality testing (up to $3.317 \times 10^{24}$ and probabilistic beyond) paired with Brent's Pollard–Rho factorization to compute sequences up to 40 digits in the browser.
- **Interactive Trajectory Visualization**: Toggle between $\log_{10}$ and linear scales, inspect terms on hover, click points to jump to any step, and overlay a second sequence for direct comparison.
- **Cycle & Classification Detection**: Automatically identifies terminating sequences, perfect numbers, aspiring chains, amicable pairs (period 2), sociable cycles (period $\ge 3$), and open sequences (such as the Lehmer Five: `276, 552, 564, 660, 966`).
- **Term & Divisor Inspector**: Inspect full prime factorizations, $\sigma(n)$ and $s(n)$ sums, abundance ratios, and proper divisor lists, or export any sequence as CSV.
- **Shareable URLs**: Query parameters (`?n=138&cmp=276&scale=log`) preserve the current exploration state.

## Running Locally

Because the app uses ES modules (`<script type="module">`), serve the directory with any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Running Tests

Unit tests use Node's built-in test runner:

```bash
node --test tests/aliquot.test.mjs
```

## Deploying to GitHub Pages

1. Push this directory to a GitHub repository.
2. Open **Settings → Pages** in your repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose your `main` branch and `/ (root)` folder, and click **Save**.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.
