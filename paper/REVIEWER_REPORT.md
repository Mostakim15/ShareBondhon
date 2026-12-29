# Critical Peer Review Report (Initial 6-Page Draft)

**Manuscript Reviewed:** *ShareBondhon: A Modular Bilingual Multi-Vendor Marketplace Architecture for Safe Essential Goods Redistribution in Bangladesh* (6 pages, December 2026 draft)  
**Reviewer Decision:** **Major Revision**

---

## Summary
The draft describes ShareBondhon, an applied software architecture and working multi-vendor marketplace designed for Bangladesh across medicines, books, clothing, and reusable second-hand goods. Its core strengths are honesty about scope (no fabricated user metrics), clear architectural decomposition, and grounding in recent Bangladesh waste-disposal literature. However, auditing the draft against the current repository, running the actual `pytest` suite, and verifying every DOI against Crossref revealed **significant factual drift**, **one serious citation attribution error**, **missing implementation updates**, and **unexecuted test claims**.

---

## Major Issues

### M1. Incorrect Author Attribution & Incomplete Metadata in References
- **Ref. 8 (`doi:10.1080/13504509.2023.2205831`):** The draft attributes this paper to *"Sposato, R., Preßler, J., et al. (2023)"*. Crossref metadata confirms the actual authors are **Ralph Hansmann and Claudia R. Binder (2023)**, *International Journal of Sustainable Development & World Ecology*, **30(7), 792–813**. This is a critical bibliographic error that must be corrected.
- **Ref. 9 (`doi:10.1108/SRJ-09-2020-0386`):** The draft omits all author names, volume, issue, and page numbers (*"verify full author list, volume & pages via DOI"*). Crossref confirms: **Rubén Mancha, David Nersessian, and John Marthinsen**, *Social Responsibility Journal*, **18(5), 918–934** (2022; published online June 2021).
- **Ref. 1, 2, 3, 4, 5, 6:** Incomplete author lists (`et al.`), missing issue/article identifiers (`e0000168`, `e70007`), and unverified journal formatting.
- **SIRUM:** Discussed in Section 2.2 and Table 1 without a corresponding entry in the References section.
- **Status in Revision:** ✅ **Resolved.** All 9 DOIs verified via Crossref API and formatted in `references.bib`; SIRUM cited cleanly as a platform reference (`@misc`).

### M2. Severe Drift Between Draft Claims and Actual Repository State
The draft significantly understates—and in places contradicts—the current implementation:
1. **Donations module:** Draft repeatedly claims donations are *"a client-side prototype stored in browser `localStorage`"*. In reality, the codebase implements full database-backed `Donation` and `DonationAccount` models (`dashboard.0002`, `dashboard.0003`), money donations with SSLCommerz Sandbox initiation and callback auto-confirmation, manual receiving accounts (bKash, Nagad, Bank), and bulk/product donations requiring a pickup address.
2. **Codebase size & API surface:** Draft reports `49` models, `131` `/api/v1/` routes, `168` Python files (`12,320` lines), `52` JS/JSX files (`18,523` lines), `5` CSS files (`3,767` lines). Measured actual values are **`55` domain models**, **`168` `/api/v1/` routes**, **`169` Python files (`12,994` lines)**, **`53` JS/JSX files (`19,559` lines)**, and **`5` CSS files (`3,987` lines)**.
3. **Omitted implemented subsystems:** Two-tier Seller KYC (`PRIMARY` vs. `BUSINESS`) with strict product submission gate (`sellers.0004`), free community giveaways & discounts (`products.0003`: `is_free`, `original_price`, `discount_percent`), Bangladeshi mobile validation (`normalize_bd_phone()` + `BdPhoneInput`, `^01[3-9]\d{8}$`), Google OAuth 2.0 sign-in, SSLCommerz Sandbox checkout + COD, pluggable auto-shipping adapters (Pathao & RedX Sandbox, Steadfast slot), `OfferBanner` & `ShippingRate` manager controls, and live cloud deployment (Vercel + Render + PostgreSQL 18.7).
- **Status in Revision:** ✅ **Resolved.** All sections, metrics, Table 2, and Figures 1–2 updated to match the verified repository state.

### M3. Unexecuted Test Claims & Unreported Integration Regression
The draft states tests could not be run (*"we do not claim executed pass logs"*). Running `pytest tests/test_sharebondhon_api.py -v` in the project environment yielded:
- **13 passed, 2 failed in `58.54 s`** (Python `3.14.6`, Django `6.1.4`, `pytest 9.2.0`, SQLite).
- Both failures occur at `POST /api/v1/products/{prod_id}/submit/` returning HTTP `400` instead of `200` in:
  1. `test_medicine_expiry_safety_compliance_and_product_approval` (line 306)
  2. `test_multi_angle_image_upload_size_check_and_selective_manager_approval` (line 725)
- Code inspection confirms the root cause: both legacy tests create seller fixtures *before* the two-tier KYC gate was added, so `product.seller.get_kyc_missing_items()` correctly blocks submission with `kyc_required: True`.
- **Status in Revision:** ✅ **Resolved transparently.** Exact results are reported honestly in Section 5 & Table 3 without modifying source code or fabricating a 15/15 pass claim. Updating those two legacy fixtures is listed in Future Work & Manual Verification.

### M4. Missing Empirical Evaluation (Performance, Usability, Waste Impact)
As an applied systems paper, ShareBondhon lacks load-testing benchmarks (e.g., concurrent `select_for_update()` checkout throughput under PostgreSQL), usability evaluation (e.g., SUS score among Bangla/English users), and real-world waste diversion data.
- **Status in Revision:** ⚠️ **Cannot be fabricated.** Explicitly documented in Limitations (Section 6) and Future Work (Section 7) as prerequisites for impact claims.

### M5. Media Persistence & External Provider Reliability Risk
Production deployment on Render Free Tier uses an ephemeral local filesystem (`FileSystemStorage`), and `MEDIA_URL` is only mounted when `DEBUG=True`. Although `ProductImageSerializer.get_image_url()` was updated to support persistent HTTPS `image_key` URLs, **file-uploaded seller KYC documents, product photos, and offer banner images require external object storage (S3/R2)** for durable production use. In addition, during live sandbox checks, **RedX Sandbox** returned `200 OK`, whereas **Pathao Sandbox** timed out at the HTTP layer (`curl: (28)`).
- **Status in Revision:** ✅ **Documented accurately** in Implementation & Limitations.

### M6. Regulatory & Pharmaceutical Safety Boundary
Software checks verify user-entered dates and document uploads, not physical drug integrity, counterfeit detection, temperature excursions, or legal dispensing authorization under Bangladesh's Directorate General of Drug Administration (DGDA).
- **Status in Revision:** ✅ **Retained and sharpened** in Limitations and Abstract.

---

## Minor Issues

- **m1. Django version mismatch:** Draft lists `Django>=5.2,<7.0` without noting the tested runtime version (`Django 6.1.4`, `Python 3.14.6`). Fixed.
- **m2. Missing LaTeX source & BibTeX:** Draft was PDF-only; arXiv requires clean `.tex` source, `.bib` file, and standalone vector figures. Fixed (`main.tex`, `references.bib`, `figures/*.svg`).
- **m3. Stale `Figure 1` dashed boxes:** The draft marks `donations` as unimplemented/prototype inside the API diagram. Fixed in updated `fig1_architecture.svg`.
- **m4. Figure 2 omits Tier-Aware KYC Gate:** Medicine and media workflow did not show the newly added HTTP `400` KYC submission gate (`kyc_required=True`). Fixed in updated `fig2_pipelines.svg`.
- **m5. Subtle `unverified pricing-savings claims` note & arXiv metadata:** Retain note discouraging "up to 50% savings" marketing claims as measured results; avoid implying arXiv acceptance. Fixed.
- **m6. Tone & conciseness:** Tighten repetitive sentences and ensure natural researcher prose. Fixed.

---

## Overall Recommendation
After resolving M1–M3, M5–M6, and m1–m6, the paper is **technically accurate, honest about its real verification results, free of fabricated claims, and suitable as an applied software-engineering / circular-economy systems preprint** (recommended arXiv category: `cs.SE` or `cs.CY`, cross-list `cs.SI` as appropriate). Adding load benchmarks and a pilot user study would strengthen it further for peer-reviewed venue submission.
