import assert from "node:assert/strict";
import test from "node:test";
import { crc32, createStoreZip } from "../lib/zip.ts";

test("crc32 matches standard IEEE 802.3 vector", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test("createStoreZip writes valid local headers, central directory, and EOCD", () => {
  const zip = createStoreZip([
    { name: "01-cover.png", data: Uint8Array.from([1, 2, 3, 4]) },
    { name: "02-code.png", data: Uint8Array.from([5, 6]) },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of Central Directory signature PK\x05\x06 (last 22 bytes with empty comment)
  const eocdOffset = zip.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);

  const ascii = new TextDecoder().decode(zip);
  assert.equal(ascii.includes("01-cover.png"), true);
  assert.equal(ascii.includes("02-code.png"), true);
});

test("createStoreZip handles empty entries", () => {
  const zip = createStoreZip([]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(zip.byteLength, 22);
  assert.equal(view.getUint32(0, true), 0x06054b50);
  assert.equal(view.getUint16(8, true), 0);
});
