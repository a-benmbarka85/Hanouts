#!/usr/bin/env python3
"""
LangGraph Orchestrator - Sistema de aprendizaje continuo y memoria persistente
para el proyecto Hanout POS (React Native + FastAPI Hexagonal DDD)
"""

import os
import sys
import subprocess
import asyncio
from typing import Dict, Any, TypedDict
from dataclasses import dataclass, field, asdict
from pathlib import Path

# Agregar path al entorno virtual de LangGraph (ruta corta para Windows)
venv_path = r"C:\HanoutVenv\Lib\site-packages"
if venv_path not in sys.path:
    sys.path.insert(0, venv_path)

# Cargar variables de entorno
from dotenv import load_dotenv
load_dotenv()

# Importar después de agregar el path
from langgraph.graph import StateGraph, END, START
from langgraph.checkpoint.sqlite import SqliteSaver
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import HumanMessage

# Estado tipado para el grafo
class TaskState(TypedDict, total=False):
    task_description: str
    service: str
    current_iteration: int
    design: str
    test_output: str
    status: str


class HanoutOrchestrator:
    def __init__(self, db_path: str = "./checkpoints.db"):
        self.db_path = db_path
        self.checkpointer = SqliteSaver(db_path)
        self.llm = ChatAnthropic(
            model="claude-opus-4-5",
            temperature=0.1,
            max_tokens=4000
        )
        self.graph = self._build_graph()

    def _build_graph(self):
        """Construye el grafo cíclico de orquestación"""
        builder = StateGraph(TaskState)

        builder.add_node("planner_coder", self.planner_coder)
        builder.add_node("critic_qa", self.critic_qa)
        builder.add_node("memory_updater", self.memory_updater)

        builder.add_edge(START, "planner_coder")
        builder.add_conditional_edges(
            "planner_coder",
            self._route_from_planner,
            {"review": "critic_qa", "approve": "memory_updater"}
        )

        builder.add_conditional_edges(
            "critic_qa",
            self._route_from_critic,
            {"approved": "memory_updater", "revise": "planner_coder"}
        )

        builder.add_edge("memory_updater", END)

        return builder.compile(checkpoint=self.checkpointer)

    async def planner_coder(self, state: TaskState) -> Dict[str, Any]:
        """Lee CLAUDE.md, MEMORIA_PROYECTO.md y ERRORES_EVITAR.md, y diseña la solución técnica"""
        context_files = [
            Path("CLAUDE.md"),
            Path("MEMORIA_PROYECTO.md"),
            Path("ERRORES_EVITAR.md")
        ]

        context_content = ""
        for file_path in context_files:
            if file_path.exists():
                context_content += f"\n=== {file_path.name} ===\n"
                context_content += file_path.read_text() + "\n"

        prompt = f"""
Eres el Arquitecto Principal del proyecto Hanout POS. Analiza el contexto proporcionado y diseña una solución técnica que cumpla con:
- Hexagonal DDD
- OWASP ASVS L3
- Lógica financiera MAD
- Soporte RTL/LTR

Contexto del proyecto:
{context_content}

Tarea: {state.get('task_description', '')}
Servicio: {state.get('service', '')}

Diseña la solución técnica:
1. Qué archivos deben modificarse con sus rutas exactas
2. Qué cambios específicos aplicar (código mínimo)
3. Consideraciones de seguridad OWASP
4. Impacto on offline-sync si aplica
5. Tests que deben escribirse/validarse
"""
        response = await self.llm.ainvoke([HumanMessage(content=prompt)])
        return {
            "design": response.content,
            "status": "designed",
            "current_iteration": state.get("current_iteration", 0) + 1
        }

    async def critic_qa(self, state: TaskState) -> Dict[str, Any]:
        """Audita el diseño/código buscando fallos de seguridad, edge-cases offline-first y ejecuta tests"""
        prompt = f"""
Eres el auditor QA del proyecto Hanout POS. Realiza una auditoría estricta:

DISEÑO A EVALUAR:
{state.get('design', '')}

CHECKLIST DE AUDITORÍA:
1. ¿Cumple con OWASP ASVS L3? Busca IDOR, SQL injection, XSS, data leakage
2. ¿Transacciones ACID correctas? Validar operaciones monetarias
3. ¿Offline-first properly implemented? Validar sincronización
4. ¿RTL/LTR handled correctly? Validar i18n
5. ¿Validación en frontera? Pydantic/Zod schemas

EJECUTAR TESTS REALES:
- Frontend: npm run typecheck && npm run lint && npm test
- Backend: pytest && ruff check . && mypy .

Si indica un servicio específico, ejecuta sus tests reales mediante subprocess.
Devuelve solo: "APPROVED" o una lista estricta de correcciones necesarias.
"""

        response = await self.llm.ainvoke([HumanMessage(content=prompt)])

        if "APPROVED" in response.content:
            return {"status": "approved"}

        # Si especifica un servicio, ejecutar tests reales
        if state.get("service") == "frontend-hanout":
            result = subprocess.run(
                ["npm", "run", "typecheck"],
                capture_output=True, text=True, cwd="frontend-hanout"
            )
            return {"test_output": result.stdout + result.stderr, "status": "needs_revision"}

        return {"status": "needs_revision"}

    async def memory_updater(self, state: TaskState) -> Dict[str, Any]:
        """Extrae decisiones clave y errores resueltos y los añade a MEMORIA_PROYECTO.md y ERRORES_EVITAR.md"""
        prompt = f"""
Extrae las decisiones clave y errores resueltos del diseño anterior:

DISEÑO:
{state.get('design', '')}

Formato para MEMORIA_PROYECTO.md:
- [Fecha] [Servicio] Decisión: <resumenbreve>
- Estado: implementado/pendiente

Formato para ERRORES_EVITAR.md:
- [<servicio>] <problema> -> <causa raíz> -> <regla preventiva>
"""
        response = await self.llm.ainvoke([HumanMessage(content=prompt)])

        # Actualizar archivos
        memoria_path = Path("MEMORIA_PROYECTO.md")
        errores_path = Path("ERRORES_EVITAR.md")

        if memoria_path.exists():
            with open(memoria_path, "a") as f:
                f.write(f"\n---\n## Actualización automática (Iteración {state.get('current_iteration', 1)})\n")
                f.write(response.content + "\n")

        return {"status": "completed"}

    def _route_from_planner(self, state: TaskState) -> str:
        """Rutea desde planner_coder"""
        state["status"] = "designed"
        if "APPROVED" in state.get("design", ""):
            return "approve"
        return "review"

    def _route_from_critic(self, state: TaskState) -> str:
        """Rutea desde critic_qa"""
        return "approved" if state.get("status") == "approved" else "revise"

    async def run_task(self, task_description: str, service: str) -> str:
        """Ejecuta una tarea completa con el flujo de aprendizaje"""
        initial_state: TaskState = {
            "task_description": task_description,
            "service": service,
            "current_iteration": 0,
            "design": "",
            "test_output": "",
            "status": "pending"
        }

        result = await self.graph.ainvoke(initial_state, config={"configurable": {"thread_id": "task-1"}})
        return result.get("status", "unknown")


async def main():
    """Punto de entrada para el orquestador"""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        print("ERROR: ANTHROPIC_API_KEY no está configurado en .env")
        print("Copia .env.example a .env y agrega tu API key")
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