# Logo — Pharma Cure (فارما كيور)

Both files come from the company's own website, `pharmacureonline.com` (Pharma Cure
Pharmaceutical Industries, Egypt — Sadat City plant, Obour, HQ 2/4 Anwar El Mofty St, Nasr City).

- `icon-192.png`, `icon-512.png`, `logo.svg`, and the square mark inside `logos.js` (`GLOGO`):
  https://pharmacureonline.com/wp-content/uploads/2023/12/cropped-PCP-02.svg-removebg-preview-192x192.png
  (270x270 original used for the 512 icon). Blue globe + red PCP letters.
- Invoice-header wordmark inside `logos.js` (`GWORD`):
  https://pharmacureonline.com/wp-content/uploads/2025/08/pharma-logo.png
  The site serves this wordmark in white for a dark header. The invoice header puts it on a small
  white card, so it is tinted to the brand blue (#2D3198) here. Same artwork, colour only.

To swap the logo: replace `icon-192.png`, `icon-512.png`, `logo.svg`, and the two data URIs in
`logos.js` (GLOGO = square mark, GWORD = wordmark). Nothing else references the images.
