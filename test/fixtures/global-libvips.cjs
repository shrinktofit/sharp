/*!
  Copyright 2026 shrinktofit.
  SPDX-License-Identifier: Apache-2.0
*/

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');

const consumerRequire = createRequire(join(process.argv[2], 'package.json'));
const sharpRequire = createRequire(consumerRequire.resolve('sharp/package.json'));
const sharp = consumerRequire('sharp');
const nativePath = sharpRequire.resolve('@img/sharp-linux-x64/sharp.node');
assert.equal(sharpRequire('@img/sharp-linux-x64/package').name, process.argv[3]);
assert.ok(consumerRequire.cache[nativePath], 'Sharp must load the packed native addon');

async function main() {
  for (const format of ['png', 'webp', 'jpeg']) {
    const options = format === 'webp' ? { lossless: true } : {};
    const encoded = await sharp({
      create: { width: 4, height: 3, channels: 4, background: { r: 12, g: 34, b: 56, alpha: 1 } }
    }).toFormat(format, options).toBuffer();
    const { data, info } = await sharp(encoded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [4, 3, 4]);
    const expected = [12, 34, 56, 255];
    const tolerance = format === 'jpeg' ? 3 : 0;
    for (let offset = 0; offset < data.length; offset++) {
      assert.ok(Math.abs(data[offset] - expected[offset % 4]) <= tolerance, `${format}: unexpected pixel at ${offset}`);
    }
  }

  const maps = readFileSync('/proc/self/maps', 'utf8');
  assert.doesNotMatch(maps, /sharp-libvips-linux-x64/, 'Bundled libvips must not be loaded');
  const libraries = [...new Set(maps.split('\n')
    .filter(line => /\/(?:libvips(?:-cpp)?|libglib-2\.0|libgobject-2\.0)\.so\./.test(line))
    .map(line => line.slice(line.indexOf('/'))))];
  assert.ok(libraries.some(path => path.includes('/libvips.so.42')));
  assert.ok(libraries.some(path => path.includes('/libglib-2.0.so.0')));
  console.log(JSON.stringify({
    sharpVersion: sharp.versions.sharp,
    libvipsVersion: sharp.versions.vips,
    electronVersion: process.versions.electron,
    nativePath,
    libraries,
    formats: ['png', 'webp', 'jpeg']
  }));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
