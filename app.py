"""Compatibility entry point. Implementations live in the zhishi package."""
from pathlib import Path
import sys

# Reuse the local dependencies when launched outside the development shell.
local_dependencies = Path(__file__).resolve().parent / '.runtime' / 'app-deps'
if local_dependencies.is_dir():
    sys.path.append(str(local_dependencies))

from zhishi.config import OWNER, ROOT
from zhishi.core.clock import deadline, now, stamp
from zhishi.service import Pilot
from zhishi.web.handler import Handler
from zhishi.runtime import main

__all__ = ["Pilot", "Handler", "ROOT", "OWNER", "now", "stamp", "deadline", "main"]

if __name__ == "__main__":
    main()
