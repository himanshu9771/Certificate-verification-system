# Agensi Certificate Verification Skill

A local AI-agent skill derived from the certificate OCR and record-comparison use case in CertiVerify. It packages the verification workflow without requiring the original React frontend, Express server, MongoDB database, JWT authentication, or remote hosting.

## Included
- Root-level `SKILL.md` with Agensi-compatible name/description frontmatter.
- Tesseract.js OCR script.
- Comparison against a user-supplied trusted JSON records file.
- JSON and human-readable CLI output.
- Example records format.

## Quick start
```bash
npm install
node scripts/verify-certificate.js --image ./certificate.jpg --records ./examples/trusted-records.example.json
```

Replace the example file with records from an institution or other source the user is authorized to rely on. The example record is fictional.

## Important limits
This is OCR-assisted screening, not cryptographic verification. It does not query the original MongoDB database, create records, issue certificates, or access the original web application's APIs. OCR can make mistakes. A matching ID and name are not proof of authenticity; confirm important results directly with the issuing institution.

See `SKILL.md` for agent instructions and requirements.
