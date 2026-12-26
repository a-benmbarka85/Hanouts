#!/usr/bin/env python3
"""
Script wrapper para ejecutar el LangGraph orquestador desde la raíz del proyecto.
"""

import os
import sys
import asyncio

# Agregar path al entorno virtual de LangGraph (ruta corta para Windows)
venv_path = r"C:\HanoutVenv\Lib\site-packages"
if venv_path not in sys.path:
    sys.path.insert(0, venv_path)

# Agregar path al directorio del orquestador
orchestrator_dir = os.path.join(os.path.dirname(__file__), "tools", "langgraph-orchestrator")
if orchestrator_dir not in sys.path:
    sys.path.insert(0, orchestrator_dir)

# Cargar variables de entorno
from dotenv import load_dotenv
load_dotenv()

from orchestrator import HanoutOrchestrator

async def main():
    """Punto de entrada para el orquestador desde la raíz del proyecto"""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        print("ERROR: ANTHROPIC_API_KEY no está configurado en .env")
        print("Copia tools/langgraph-orchestrator/.env.example a .env y agrega tu API key")
        return

    orchestrator = HanoutOrchestrator(db_path="./checkpoints.db")

    # Ejemplo de uso
    result = await orchestrator.run_task(
        task_description="Implementar endpoint de búsqueda de productos por código de barra",
        service="pos-gateway"
    )
    print(f"Estado final: {result}")

if __name__ == "__main__":
    asyncio.run(main())