/*!
  Copyright 2026 shrinktofit.
  SPDX-License-Identifier: Apache-2.0
*/

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

assert.equal(process.platform, 'linux', 'This target requires Linux');
assert.equal(process.arch, 'x64', 'This target requires x64');

const root = join(__dirname, '..');
const target = 'linux-x64-global-libvips';
const packageDirectory = join(__dirname, target);
const sharp = require('../package.json');
const metadata = require(`./${target}/package.json`);
assert.equal(metadata.version, sharp.version, 'Native package must match its Sharp source version');

execFileSync(process.execPath, [join(__dirname, 'from-local-build.js'), '--target', target], {
  cwd: root,
  stdio: 'inherit'
});

const binary = join(packageDirectory, 'lib', 'sharp-linux-x64.node');
const dynamicSection = execFileSync('readelf', ['--dynamic', binary], { encoding: 'utf8' });
const requiredLibraries = [...dynamicSection.matchAll(/\(NEEDED\).*\[([^\]]+)\]/g)].map(match => match[1]);
for (const library of ['libvips-cpp.so.42', 'libvips.so.42', 'libglib-2.0.so.0', 'libgobject-2.0.so.0']) {
  assert.ok(requiredLibraries.includes(library), `Expected a dynamic dependency on ${library}`);
}

const versionSection = execFileSync('readelf', ['--version-info', binary], { encoding: 'utf8' });
const requiredSymbolVersions = {};
for (const family of ['GLIBC', 'GLIBCXX', 'CXXABI']) {
  const versions = [...new Set([...versionSection.matchAll(new RegExp(`\\b${family}_([\\d.]+)`, 'g'))]
    .map(match => match[1]))];
  versions.sort((left, right) => {
    const a = left.split('.').map(Number);
    const b = right.split('.').map(Number);
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
      const difference = (a[index] || 0) - (b[index] || 0);
      if (difference) return difference;
    }
    return 0;
  });
  requiredSymbolVersions[family] = versions.at(-1);
}

const builtAgainst = {};
for (const library of ['vips-cpp', 'glib-2.0', 'gobject-2.0']) {
  builtAgainst[library] = execFileSync('pkg-config', ['--modversion', library], { encoding: 'utf8' }).trim();
}
const binding = readFileSync(join(root, 'src', 'binding.gyp'), 'utf8');
const info = {
  name: metadata.name,
  version: metadata.version,
  sharpVersion: sharp.version,
  sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  nodeApiTarget: Number(binding.match(/NAPI_VERSION=(\d+)/)[1]),
  node: process.version,
  buildEnvironment: readFileSync('/etc/os-release', 'utf8').trim(),
  compiler: execFileSync('c++', ['--version'], { encoding: 'utf8' }).split('\n')[0],
  builtAgainst,
  requiredLibraries,
  requiredSymbolVersions,
  sha256: createHash('sha256').update(readFileSync(binary)).digest('hex')
};
writeFileSync(join(packageDirectory, 'build-info.json'), `${JSON.stringify(info, null, 2)}\n`);
appendFileSync(join(packageDirectory, 'README.md'),
  `\n${readFileSync(join(root, 'docs', 'install-global-libvips.md'), 'utf8')}\n` +
  `\n## This build\n\n\`\`\`json\n${JSON.stringify(info, null, 2)}\n\`\`\`\n`);
console.log(JSON.stringify(info, null, 2));
