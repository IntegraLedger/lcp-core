// All that the package asks of a runtime beyond the language itself. Nothing else that a runtime adds has a type here, so
// that source which uses it does not compile.
declare class TextEncoder {
  encode(text: string): Uint8Array<ArrayBuffer>;
}
declare class TextDecoder {
  constructor(encoding: "utf-8", options: { fatal: true; ignoreBOM: true });
  decode(bytes: Uint8Array): string;
}
