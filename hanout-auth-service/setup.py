#!/usr/bin/env python
"""Setup script for hanout-auth-service package"""

from setuptools import setup, find_packages

setup(
    name="hanout-auth",
    version="0.1.0",
    description="Authentication service for Hanout POS",
    packages=find_packages(where="src"),
    package_dir={"": "src"},
    python_requires=">=3.11",
    install_requires=[
        "fastapi>=0.109.0",
        "uvicorn[standard]>=0.27.0",
        "pydantic>=2.5.0",
        "python-jose[cryptography]>=3.3.0",
        "passlib[argon2]>=1.7.4",
        "psycopg[binary,pool]>=3.1.0",
        "sqlalchemy>=2.0.0",
        "redis[hiredis]>=5.0.0",
        "structlog>=24.1.0",
    ],
)