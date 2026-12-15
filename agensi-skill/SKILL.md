---
name: certificate-verification
description: Extract text from certificate images with Tesseract OCR, compare it against a user-supplied trusted records file, and return a cautious authenticity assessment with evidence. Use when asked to verify, inspect, or compare a certificate image against provided official records.
---

# Certificate Verification Skill

Use this skill to inspect a certificate image and compare its visible details with a trusted local records file. The skill runs entirely on the buyer's machine. It does not connect to the original CertiVerify website, MongoDB, or an external server.

## When to use
- A user supplies a certificate image and asks whether it matches a trusted record.
- A user provides a local JSON records file and asks to check a certificate ID, student name, domain, or dates.
- A user requests OCR text extraction from a certificate image.

## Requirements
- Node.js 18 or newer.
- npm.
- Tesseract.js 7 (installed from npm on first setup).
- A local image file supported by Tesseract.js (PNG, JPG, JPEG, TIFF, or another supported format).
- For record comparison, a user-provided JSON file containing trusted records. The file must be supplied by the user; do not infer that any public or unverified record is authoritative.

## Setup
From this skill directory:
```bash
npm install
```

The first OCR run may download Tesseract language data from the configured Tesseract.js source. Internet access may therefore be needed on first run; subsequent runs may use the local cache. Do not claim fully offline operation unless language data has already been cached.

## Commands

Extract text only:
```bash
node scripts/verify-certificate.js --image ./certificate.jpg
```

Compare with trusted local records:
```bash
node scripts/verify-certificate.js --image ./certificate.jpg --records ./trusted-records.json
```

Look up a certificate ID from trusted records:
```bash
node scripts/verify-certificate.js --id CERT-2026-1001 --records ./trusted-records.json
```

Print machine-readable JSON:
```bash
node scripts/verify-certificate.js --image ./certificate.jpg --records ./trusted-records.json --json
```

## Trusted records format
The records file must be an array of objects:
```json
[
  {
    "certificateId": "CERT-2026-1001",
    "studentName": "Asha Sharma",
    "domain": "Full Stack Development",
    "startDate": "2026-01-15",
    "endDate": "2026-04-15",
    "issueDate": "2026-04-20"
  }
]
```

## How to interpret results
- `record_found`: an ID-only lookup found a record; no image/name comparison was performed.
- `record_match`: certificate ID was found and the extracted name matched after conservative normalization.
- `record_mismatch`: certificate ID exists, but the extracted name does not match.
- `record_not_found`: no matching ID was found in the supplied records.
- `id_not_detected`: OCR could not confidently extract a certificate ID.
- `ocr_only`: text was extracted without any trusted records supplied.

These are automated screening outcomes, not legal or institutional determinations. OCR can misread characters, certificate layouts differ, and a matching ID/name does not prove that a certificate is genuine. Always confirm through the issuing institution using independently obtained contact details before relying on the result.

## Privacy and safety
- Process files locally; do not upload certificate images or records to a third-party service.
- Do not print, store, or transmit full OCR text unless the user asks.
- The script does not send data to the author's services.
- Never expose personal data from one certificate to another user.
- Treat a mismatch as a reason for manual review, not proof of fraud.
- Do not modify source images or represent OCR output as cryptographic validation.

## Agent workflow
1. Identify the image file and, when requested, the trusted records file.
2. Confirm the file paths with the user if ambiguous.
3. Run the command using the skill's local script.
4. Present the verdict, extracted certificate ID/name, matched record fields, and confidence caveats.
5. Recommend issuer-side manual confirmation for consequential decisions.
