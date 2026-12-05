# Linux x64 with global libvips

This target provides the Sharp 0.34.5 native addon dynamically linked against
externally-installed libvips and GLib. It does not bundle these libraries.
The Sharp C++ source and JavaScript API remain upstream code.

The package name is `@shrinktofit/sharp-linux-x64-global-libvips`. Its publication
target is public npm.
Pushes and pull requests only build and test artifacts. A manual workflow run can
request OIDC publication after the build and runtime regression jobs pass.

## Runtime requirements

- Linux, x64, glibc. A musl build needs a separate target.
- Global libvips meeting Sharp's `config.libvips` requirement (>= 8.17.3 for
  Sharp 0.34.5), including `libvips-cpp.so.42` and `libvips.so.42`.
- GLib/GObject, libstdc++ and the runtime dependencies of that libvips installation.
- A Node-API v9-compatible Node.js or Electron runtime.

`build-info.json` records the source commit, build environment, library versions,
required ELF libraries, native addon's required symbol versions, and binary hash.
The binary's symbol versions do not describe the requirements of every library
provided by the operating system. The runtime environment must also satisfy the
dependencies of its own libvips installation.

CI builds and tests in Ubuntu 26.04 containers. This is the build/test environment,
not an Ubuntu-specific runtime check. The runtime test installs library packages
without their development packages or a C++ compiler.

## Build and pack

From the repository root, with the C++ toolchain, pkg-config and libvips development
files installed:

```sh
npm install --ignore-scripts
SHARP_FORCE_GLOBAL_LIBVIPS=1 node --run build
node npm/package-global-libvips.js
mkdir -p artifacts
cd npm/linux-x64-global-libvips
npm pack --pack-destination ../../artifacts
```

The shared `npm/from-local-build.js` script accepts `--target` to select this
package directory. Its default behavior for upstream platform packages is retained.

## Consume the CI artifact

Keep the official Sharp JavaScript package and override only its Linux x64 native
dependency. For a downloaded tarball, configure pnpm as follows, replacing the
path with the actual artifact location:

```yaml
overrides:
  'sharp@0.34.5>@img/sharp-linux-x64': 'file:/absolute/path/to/native-package.tgz'

allowBuilds:
  sharp: false
```

Disabling Sharp's install script prevents automatic source builds when global
libvips development files happen to be present. The native package exports the
same `./sharp.node` and `./package` subpaths as the upstream native package.
The override is specific to the matching Sharp source version; other platforms
continue to use their upstream native packages.

Once version 0.34.5 is available on public npm, use this registry alias instead:

```yaml
overrides:
  'sharp@0.34.5>@img/sharp-linux-x64': 'npm:@shrinktofit/sharp-linux-x64-global-libvips@^0.34.5'

allowBuilds:
  sharp: false
```

## Public npm publishing

The package's publish configuration pins public access and
`https://registry.npmjs.org/`. No npm write token is stored in this repository.

For a new package, first bootstrap publication with an authenticated maintainer
account. Then add a GitHub Actions trusted publisher in the package settings:

- Organization or user: `shrinktofit`
- Repository: `sharp`
- Workflow filename: `prebuild-global-libvips.yml`
- Environment: leave empty (the workflow does not select a GitHub environment)
- Allowed actions: enable direct `npm publish`

Run the `Prebuild global libvips` workflow on the `global-libvips` branch with
`publish` enabled to release a new version. The publish job downloads the exact
artifact from the successful build, verifies its checksum and uses OIDC on a
GitHub-hosted runner. An ordinary push, a pull request, or a manual run with
`publish` disabled cannot publish.

Before another release, update the source and native package versions together.
A version already present on npm cannot be published again. A new trusted-publisher
configuration must complete its first successful publication within npm's
validation window; see the [npm trusted-publishing documentation](https://docs.npmjs.com/trusted-publishers/).
