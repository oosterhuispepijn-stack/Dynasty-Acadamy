# Source before rust-anything / cargo on this Windows machine (GNU toolchain, no MSVC):
#   . rust/env.sh
# - WinLibs MinGW gives dlltool + as for raw-dylib imports.
# - napi on windows-gnu loads Node's symbols at run time (dyn-symbols); its build script only
#   needs LIBNODE_PATH to hold a libnode.dll and an empty import archive.
export PATH="$HOME/.cargo/bin:/c/Users/pepijn.oh/AppData/Local/Microsoft/WinGet/Packages/BrechtSanders.WinLibs.POSIX.UCRT_Microsoft.Winget.Source_8wekyb3d8bbwe/mingw64/bin:$PATH"
export LIBNODE_PATH="$(cygpath -w "$HOME/.rust-anything-libnode")"
