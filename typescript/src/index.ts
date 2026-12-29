export { hashAtr, hashesEqual } from "./hash.js";
export {
  writeHashHex,
  readHashHex,
  writeHashLcpString,
  readHashLcpString,
  writeLegalContext,
  readLegalContext,
  writeHashBytes,
  readHashBytes,
  type LegalContext,
  type ReadLegalContext,
} from "./forms.js";
export { canonicalJson, canonicalJsonDigest } from "./canonical-json.js";
export { readJson } from "./read-json.js";
export type { RefusalWord } from "./refusal.js";
export { encodeBase64, decodeBase64, encodeBase64Url, decodeBase64Url } from "./base64.js";
export {
  buildDiscoveryDocument,
  readDiscoveryDocument,
  type DiscoveryDocument,
  type DisputeResolution,
  type Contact,
} from "./discovery.js";
