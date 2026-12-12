"""Project package initialization.

Ensures the local `collections` Django app directory is also discoverable on
`collections.__path__` even when Python's standard library `collections`
module was imported prior to adding `backend/` to `sys.path`.
"""

import collections as _stdlib_collections
from pathlib import Path

_local_collections_dir = str(Path(__file__).resolve().parent.parent / "collections")
if hasattr(_stdlib_collections, "__path__") and _local_collections_dir not in _stdlib_collections.__path__:
    _stdlib_collections.__path__.insert(0, _local_collections_dir)
