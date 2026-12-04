# Linux x64 with global libvips

This target provides the Sharp 0.34.5 native addon dynamically linked against
externally-installed libvips and GLib. It does not bundle these libraries.
The Sharp C++ source and JavaScript API remain upstream code.

The package name `@shrinktofit/sharp-linux-x64-global-libvips` is provisional.
The current workflow only builds, packs and tests local artifacts. It contains
no npm publishing step and requires no npm write token or OIDC configuration.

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

After the final package name and public npm publishing are configured, this local
file override can become an `npm:` alias with a caret version range. Public
publishing and OIDC setup are intentionally a separate step.
