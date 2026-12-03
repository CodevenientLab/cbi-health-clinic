# CBI Health Clinic website (cbihealth.org.za)

Static site, no build step. Upload the whole folder to the web root (Netlify, Cloudflare Pages or any host with HTTPS). GitHub Pages deployment is configured through GitHub Actions.

## Structure
- `index.html` page markup, SEO tags and structured data
- `assets/site.css` design system
- `assets/site.js` live hours, service list, visit request wizard
- `assets/img/` logo (cropped from the clinic signage), favicons, social image
- `assets/fonts/` self-hosted Fraunces and Hanken Grotesk (SIL OFL licences included)
- `_headers` security headers for Netlify or Cloudflare Pages (GitHub Pages does not process this file)
- `sitemap.xml`, `robots.txt`

## Deploying with GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` deploys the site when changes are pushed to `main` or `master`.

1. Push this folder to a GitHub repository.
2. In the repository, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if it is not already selected.
3. Check the **Actions** tab for the deployment. The site URL is `https://<owner>.github.io/<repository>/`.

The canonical URL, sitemap and robots file are configured for `https://codevenientlab.github.io/cbi-health-clinic/`. If you later switch to `cbihealth.org.za`, update those URLs, add a `CNAME` file and point the domain's DNS records to GitHub Pages.

## Where the clinic facts live
Everything in `CONFIG`, `HOURS` and `SERVICES` at the top of `assets/site.js` drives the wizard, live open/closed badge and service list. The opening hours table, contact details and structured data in `index.html` must be edited to match.

## Receiving leads
Out of the box the final step opens a pre-filled WhatsApp message (or email) that the visitor sends. A request only reaches reception once they press Send.

To receive requests directly in the inbox, create a form endpoint (Formspree or Web3Forms) that forwards to admin@cbihealth.org.za and paste its URL into `CONFIG.endpoint` in `assets/site.js`. When set, the form posts JSON, also captures a partial lead once the visitor has given consent and contact details, shows retry and fallback options on failure, and offers WhatsApp as an extra.

## Before launch
- Confirm 068 397 2865 is a WhatsApp number.
- Confirm opening hours with the clinic (taken from the signage photo).
- Confirm whether OHS Annex 3 medicals, CCMDD collection, a landline and card payments should be listed. They were removed because they are not on the signage.
- Confirm the map pin and the National Lotteries Commission credit in the footer.
- Have the privacy notice reviewed against POPIA, including the Information Officer details.
