# LangGraph Orchestrator - Hanout POS

Sistema de aprendizaje continuo y memoria persistente para el proyecto Hanout POS.

## Requisitos

- Python 3.11+
- ANTHROPIC_API_KEY en `.env`

## Instalación

```bash
# Usar el entorno virtual preconfigurado
C:\HanoutVenv\Scripts\python.exe -m pip install -r requirements.txt

# O usar el orquestador directamente
C:\HanoutVenv\Scripts\python.exe orchestrator.py
```

## Uso

```bash
# Ejecutar una tarea específica
C:\HanoutVenv\Scripts\python.exe -c "
import asyncio
from orchestrator import HanoutOrchestrator

async def main():
    orch = HanoutOrchestrator(db_path='./checkpoints.db')
    result = await orch.run_task('implementar endpoint de búsqueda', 'pos-gateway')
    print(result)

asyncio.run(main())
"
```

## Flujo de Orquestación

```
planner_coder -> critic_qa -> (revisar si no aprobado) -> memory_updater -> END
```

## Dependencias

- langgraph: Orquestación de grafos
- langchain-anthropic: Llamadas a Claude
- langgraph-checkpoint-sqlite: Memoria persistente
- python-dotenv: Carga de variables de entorno

## Archivo de Configuración

- `.env.example`: Plantilla para variables de entorno
- `orchestrator.py`: Orquestador principal con 4 nodos:
  1. `planner_coder`: Diseño técnico
  2. `critic_qa`: Auditoría y pruebas
  3. `memory_updater`: Actualización de MEMORIA_PROYECTO.md
  4. `END`: Tarea completada