# Manual Verification Checklist Before arXiv Submission

Before uploading `paper/main.tex`, `paper/references.bib`, and `paper/figures/*` to arXiv, please complete these manual checks:

1. **Compile LaTeX on Overleaf / TeX Live (Required for arXiv)**
   - `pdflatex`/`xelatex`/`tectonic` is **not installed** on this Windows machine, so `ShareBondhon_Paper_Revised.pdf` was rendered from the exact same text, equations, tables, and vector SVG figures via headless Chromium.
   - arXiv requires native LaTeX compilation (or submitting the `.tex` + `.bib` + **PDF** figures directly). Export `fig1_architecture.svg`, `fig2_pipelines.svg`, and `fig3_literature_gaps.svg` to vector PDF (e.g., via Inkscape or Chrome Print-to-PDF) and compile `main.tex` + `references.bib` in Overleaf to confirm zero warnings/overfull boxes.

2. **Double-Check arXiv Author/Endorsement & Category**
   - Verify both author names, affiliations, and emails (`Md Mostakim Hossen`, `Md Mahadi Hasan`, Northern University Bangladesh).
   - Recommended primary category: `cs.SE` (Software Engineering) or `cs.CY` (Computers and Society), optional cross-list `cs.SI` (Social and Information Networks). First-time submitters may need an endorsement in the target category.

3. **Verify Live Production Deployment Matches Codebase**
   - Confirm that the 3-line HTTPS `image_key` fallback in `ShareBondhon/apps/products/serializers.py` and the v3 brand assets have been pushed to GitHub (`origin/main`) and redeployed on Render & Vercel before referencing live demo images in the paper.
   - Note: Demo `(Demo)` bKash/Nagad/Bank numbers in `DonationAccount` should remain clearly marked as demo or be removed/replaced with official accounts before public launch.

4. **Spot-Check Reference Details Against Publisher PDFs**
   - All 9 DOIs were verified directly against the **Crossref API** (fixing the wrong author attribution in the old draft's Ref. 8 from *Sposato et al.* to **Hansmann & Binder, 2023**, and filling in **Mancha, Nersessian, & Marthinsen, 2022/online 2021** for Ref. 9). Still confirm exact formatting of Bangladeshi authors' name order (e.g., *Majedul Hoque*, *Maeen Md. Khairul Akter*) and SIRUM access date.

5. **Optional Stronger Evidence Before Peer-Reviewed Journal/Conference Submission**
   - Update the 2 legacy `pytest` fixtures (`test_medicine_expiry_safety_compliance_and_product_approval` & `test_multi_angle_image_upload_size_check_and_selective_manager_approval`) to include KYC fields so CI reaches `15/15` green.
   - Add automated tests for the newer Donation, 2-Tier KYC, and Auto-Shipping endpoints.
   - Run concurrent PostgreSQL load tests (e.g., Locust/k6) and a small IRB-approved bilingual usability study (SUS) if targeting a peer-reviewed conference/journal.
   - Complete a DGDA regulatory review before enabling real medicine resale.

6. **Verify Repository Privacy / Cleanliness**
   - Confirm `github.com/Mostakim15/ShareBondhon` is public, contains no `.env` secrets or live API credentials, and matches the commit described in the paper.
