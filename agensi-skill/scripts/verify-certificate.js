#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createWorker } = require("tesseract.js");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) throw new Error(`Unexpected argument: ${token}`);
    const key = token.slice(2);
    if (key === "json") {
      args.json = true;
      continue;
    }
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value for --${key}`);
    args[key] = value;
    i += 1;
  }
  return args;
}

function normalize(value) {
  return String(value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function extractCertificateId(text) {
  const patterns = [
    /\bCERT[-_\s]?[A-Z0-9]{3,12}(?:[-_][A-Z0-9]{2,12})?\b/i,
    /\b[A-Z]{2,8}[-_][0-9]{3,12}\b/i
  ];
  for (const pattern of patterns) {
    const match = String(text).match(pattern);
    if (match) return match[0].replace(/[\s_]+/g, "-").toUpperCase();
  }
  return null;
}

function extractLikelyName(text, record) {
  if (!record?.studentName) return null;
  const lines = String(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const target = normalize(record.studentName);
  const match = lines.find(line => normalize(line) === target);
  return match || null;
}

function loadRecords(filePath) {
  const absolute = path.resolve(filePath);
  const parsed = JSON.parse(fs.readFileSync(absolute, "utf8"));
  if (!Array.isArray(parsed)) throw new Error("Records JSON must contain an array.");
  for (const [index, row] of parsed.entries()) {
    if (!row || typeof row !== "object" || !row.certificateId || !row.studentName) {
      throw new Error(`Record at index ${index} must include certificateId and studentName.`);
    }
  }
  return parsed;
}

async function recognizeImage(imagePath) {
  const absolute = path.resolve(imagePath);
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    throw new Error(`Image file not found: ${absolute}`);
  }
  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(absolute);
    return {
      text: result.data.text || "",
      confidence: Number.isFinite(result.data.confidence) ? result.data.confidence : null
    };
  } finally {
    await worker.terminate();
  }
}

function compare(text, records, requestedId) {
  const extractedId = requestedId || extractCertificateId(text);
  if (!records) {
    return {
      verdict: "ocr_only",
      extractedCertificateId: extractedId,
      note: "OCR text was extracted, but no trusted records file was supplied. No authenticity determination was made."
    };
  }
  if (!extractedId) {
    return {
      verdict: "id_not_detected",
      extractedCertificateId: null,
      note: "No supported certificate ID pattern was detected. Review the OCR text manually."
    };
  }
  const record = records.find(row => normalize(row.certificateId) === normalize(extractedId));
  if (!record) {
    return {
      verdict: "record_not_found",
      extractedCertificateId: extractedId,
      note: "The ID was not present in the supplied records file. This does not establish that the certificate is fraudulent."
    };
  }

  const normalizedText = normalize(text);
  const hasOcrText = normalizedText.length > 0;
  const nameMatch = hasOcrText ? normalizedText.includes(normalize(record.studentName)) : null;
  const idMatch = normalize(record.certificateId) === normalize(extractedId);
  const verdict = !hasOcrText && idMatch ? "record_found" : (nameMatch && idMatch ? "record_match" : "record_mismatch");

  return {
    verdict,
    extractedCertificateId: extractedId,
    nameMatch,
    record: {
      certificateId: record.certificateId,
      studentName: record.studentName,
      domain: record.domain ?? null,
      startDate: record.startDate ?? null,
      endDate: record.endDate ?? null,
      issueDate: record.issueDate ?? null
    },
    note: !hasOcrText
      ? "The certificate ID exists in the supplied records. No image was scanned, so the holder's name was not compared."
      : nameMatch
        ? "The certificate ID and student name match the supplied record. Confirm directly with the issuer before relying on this result."
        : "The certificate ID exists in the supplied records, but the student name could not be matched in OCR text. Manual review is required."
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.image && !args.id) {
    throw new Error("Usage: node scripts/verify-certificate.js --image <file> [--records <json>] [--json] OR --id <id> --records <json>");
  }
  if (args.id && !args.records) {
    throw new Error("--id requires --records.");
  }

  const records = args.records ? loadRecords(args.records) : null;
  let text = "";
  let confidence = null;

  if (args.image) {
    const ocr = await recognizeImage(args.image);
    text = ocr.text;
    confidence = ocr.confidence;
  }

  const result = args.id
    ? compare(args.id, records, args.id)
    : compare(text, records);

  const output = {
    ...result,
    ocrConfidence: confidence,
    extractedText: args.json ? text : undefined,
    disclaimer: "Automated OCR screening only; not proof of authenticity or fraud. Contact the issuing institution independently."
  };

  if (args.json) {
    process.stdout.write(JSON.stringify(output, null, 2) + "\n");
  } else {
    console.log(`Verdict: ${output.verdict}`);
    if (output.extractedCertificateId) console.log(`Certificate ID: ${output.extractedCertificateId}`);
    if (output.record) console.log(`Record holder: ${output.record.studentName}`);
    if (output.nameMatch !== undefined) console.log(`Name match: ${output.nameMatch ? "yes" : "no"}`);
    if (confidence !== null) console.log(`OCR confidence: ${confidence.toFixed(1)}%`);
    console.log(output.note);
    console.log(output.disclaimer);
  }
}

main().catch(error => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
