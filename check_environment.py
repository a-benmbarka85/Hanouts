#!/usr/bin/env python3
"""
Script de verificación del entorno MCP y memoria para Hanout POS.
Ubicado en la raíz del proyecto para acceso rápido.
"""

import os
import sys
from pathlib import Path

def check_environment():
    """Verifica que todos los componentes estén configurados correctamente"""

    checks = []

    # 1. Verificar archivos de memoria
    checks.append(("MEMORIA_PROYECTO.md", Path("MEMORIA_PROYECTO.md").exists()))
    checks.append(("ERRORES_EVITAR.md", Path("ERRORES_EVITAR.md").exists()))

    # 2. Verificar archivos MCP
    checks.append((".mcp.json", Path(".mcp.json").exists()))
    checks.append((".claude/memory.json", Path(".claude/memory.json").exists()))

    # 3. Verificar LangGraph
    venv_path = r"C:\HanoutVenv\Lib\site-packages"
    if venv_path not in sys.path:
        sys.path.insert(0, venv_path)

    try:
        from langgraph.graph import StateGraph, END, START
        checks.append(("LangGraph import", True))
    except ImportError as e:
        checks.append(("LangGraph import", False))

    # 4. Verificar Claude Squad (npm global)
    result = os.system("which claude-squad > /dev/null 2>&1 || which cs > /dev/null 2>&1")
    checks.append(("Claude Squad (cs)", result == 0))

    # 5. Verificar Node.js and npm
    result = os.system("npm --version > /dev/null 2>&1")
    checks.append(("npm disponible", result == 0))

    # 6. Verificar ANTHROPIC_API_KEY
    from dotenv import load_dotenv
    load_dotenv()
    api_key = os.getenv("ANTHROPIC_API_KEY")
    checks.append(("ANTHROPIC_API_KEY configurado", bool(api_key)))

    return checks

def main():
    """Imprime el estado del entorno"""
    checks = check_environment()

    print("=" * 60)
    print("CHECKLIST DE ENTORNO - Hanout POS System")
    print("=" * 60)

    all_passed = True
    for name, passed in checks:
        status = "✓ PASS" if passed else "✗ FAIL"
        print(f"  {status}  {name}")
        if not passed:
            all_passed = False

    print("=" * 60)
    if all_passed:
        print("  ✓ Todos los componentes están configurados correctamente")
    else:
        print("  ✗ Algunos componentes necesitan configuración manual")
    print("=" * 60)

    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())