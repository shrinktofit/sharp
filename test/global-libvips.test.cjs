/*!
  Copyright 2026 shrinktofit.
  SPDX-License-Identifier: Apache-2.0
*/

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { after, before, describe, it } = require('node:test');

const source = require('../package.json');
const native = require('../npm/linux-x64-global-libvips/package.json');
const fixture = join(__dirname, 'fixtures', 'global-libvips.cjs');

describe('packed global-libvips addon in a clean consumer', () => {
  /// @case Install official Sharp with a local override to the packed native target.
  /// @expect Node and Electron use the packed addon and externally-installed runtime libraries.
  let directory;
  before(() => {
    assert.ok(process.env.SHARP_GLOBAL_LIBVIPS_TARBALL, 'Set SHARP_GLOBAL_LIBVIPS_TARBALL to the packed addon');
    const archive = resolve(process.env.SHARP_GLOBAL_LIBVIPS_TARBALL);
    directory = mkdtempSync(join(tmpdir(), 'sharp-global-libvips-'));
    writeFileSync(join(directory, 'package.json'), `${JSON.stringify({
      name: 'sharp-global-libvips-consumer',
      private: true,
      type: 'commonjs',
      dependencies: { sharp: source.version, electron: '^42.6.0' }
    }, null, 2)}\n`);
    writeFileSync(join(directory, 'pnpm-workspace.yaml'),
      `overrides:\n  'sharp@${source.version}>@img/sharp-linux-x64': ${JSON.stringify(`file:${archive}`)}\n` +
      'allowBuilds:\n  sharp: false\n  electron: true\n');
    execFileSync('pnpm', ['install', '--no-frozen-lockfile', '--reporter=append-only'], {
      cwd: directory,
      stdio: 'inherit',
      timeout: 240000
    });
  }, { timeout: 250000 });

  after(() => {
    if (directory) rmSync(directory, { recursive: true, force: true });
  });

  it('encodes and decodes pixels under Node', () => {
    /// @case Load Sharp from the clean consumer and round-trip PNG, lossless WebP and JPEG pixels.
    /// @expect The packed addon preserves image data and loads global libvips rather than bundled libvips.
    const output = execFileSync(process.execPath, [fixture, directory, native.name], {
      encoding: 'utf8',
      timeout: 30000
    });
    const result = JSON.parse(output);
    assert.equal(result.sharpVersion, source.version);
    assert.equal(result.electronVersion, undefined);
    console.log(JSON.stringify({ runtime: 'node', ...result }));
  });

  it('encodes and decodes pixels under Electron', () => {
    /// @case Run the same packed addon and pixel operations inside the actual Electron binary.
    /// @expect Electron exits successfully with the same pixel results and the intended native module.
    const consumerRequire = createRequire(join(directory, 'package.json'));
    const electron = consumerRequire('electron');
    const output = execFileSync(electron, [fixture, directory, native.name], {
      encoding: 'utf8',
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      timeout: 30000
    });
    const result = JSON.parse(output);
    assert.equal(result.sharpVersion, source.version);
    assert.match(result.electronVersion, /^42\./);
    console.log(JSON.stringify({ runtime: 'electron', ...result }));
  });
});
