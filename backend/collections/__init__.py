"""Collections Django app package.

Proxies Python's standard library `collections` module in this namespace so
standard library imports (`from collections import Counter, defaultdict`) work
normally while Django submodules (`collections.models`, `collections.views`,
etc.) resolve from this directory.
"""

import os as _os
import sysconfig as _sysconfig

_stdlib_collections_dir = _os.path.join(_sysconfig.get_path("stdlib"), "collections")
if _os.path.isdir(_stdlib_collections_dir) and _stdlib_collections_dir not in __path__:
    __path__.append(_stdlib_collections_dir)

_stdlib_init = _os.path.join(_stdlib_collections_dir, "__init__.py")
if _os.path.isfile(_stdlib_init):
    with open(_stdlib_init, "r", encoding="utf-8") as _f:
        exec(compile(_f.read(), _stdlib_init, "exec"), globals())
