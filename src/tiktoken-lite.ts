/**
 * Local cl100k/o200k token counter.
 *
 * Uses gpt-tokenizer's bundled vocabularies so counting works with no network
 * access. `disallowedSpecial: new Set()` mirrors tiktoken's
 * `encode(text, disallowed_special=())` — special tokens are counted as text.
 */

import cl100k from "gpt-tokenizer/encoding/cl100k_base";
import o200k from "gpt-tokenizer/encoding/o200k_base";
import type { GptEncoding } from "gpt-tokenizer/GptEncoding";

export type EncodingName = "cl100k_base" | "o200k_base";
export type Encoding = GptEncoding;

export function build(encName: EncodingName = "cl100k_base"): Encoding {
  return encName === "cl100k_base" ? cl100k : o200k;
}

export function count(enc: Encoding, text: string): number {
  return enc.countTokens(text, { disallowedSpecial: new Set() });
}
