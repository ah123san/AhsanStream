#!/usr/bin/env python3
"""Portable offline entry point. Use --help; no third-party Python packages."""
import sys
sys.dont_write_bytecode = True

if sys.version_info < (3, 10):
    raise SystemExit("Use Python 3.10 or newer.")

from recovery_check.cli import main

if __name__ == "__main__":
    raise SystemExit(main())
