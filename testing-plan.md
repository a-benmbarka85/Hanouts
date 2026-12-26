# Plan de Testing TDD - Sistema POS Hanout

## Tabla de Contenidos
- [1. Estrategia General](#1-estrategia-general)
- [2. Test Strategy por Dominio](#2-test-strategy-por-dominio)
- [3. Tipos de Testing](#3-tipos-de-testing)
- [4. Red-Green-Refactor por Dominio](#4-red-green-refactor-por-dominio)
- [5. Property-Based Testing (Hypothesis)](#5-property-based-testing-hypothesis)
- [6. Contract Testing](#6-contract-testing)
- [7. Edge Cases & Concurrency](#7-edge-cases-concurrency)
- [8. CI/CD Integration](#8-cicd-integration)
- [9. Coverage Configuration](#9-coverage-configuration)

---

## 1. Estrategia General

```
TDD Pyramid Hanout:
┌─────────────────────────────────────┐
│  E2E Tests  (5%)                   │
│  - API Contract Tests               │
│  - OWASP ZAP Security Tests         │
│  - Rate limiting                    │
├─────────────────────────────────────┤
│  Integration Tests (20%)           │
│  - Repository adapters              │
│  - Event sourcing                   │
│  - External API mocking             │
├─────────────────────────────────────┤
│  Unit Tests (75%)                  │
│  - Domain models                    │
│  - Value Objects                    │
│  - Pure functions                   │
│  - Property-based tests             │
└─────────────────────────────────────┘
```

---

## 2. Test Strategy por Dominio

### 2.1 Auth Service (Security-Critical)

**Tecnología:** pytest + pytest-asyncio + hypothesis + bandit

**Cobertura objetivo:** 90%

**Casos de prueba críticos:**
| Test ID | Descripción | Tipo | Prioridad |
|---------|-------------|------|-----------|
| AUTH-001 | PIN brute force blocking | Security | Critical |
| AUTH-002 | Password Argon2id hashing | Security | Critical |
| AUTH-003 | JWT expiration & replay | Security | Critical |
| AUTH-004 | Biometric spoofing detection | Security | High |
| AUTH-005 | Session fixation prevention | Security | High |
| AUTH-006 | Concurrent login detection | Security | Medium |

**Ejemplo - Test de seguridad PIN brute force:**
```python
# tests/unit/test_auth_security.py
import pytest
from hypothesis import given, strategies as st
from src.domain.AuthService import AuthService
from src.domain.exceptions import RateLimitExceeded

class TestAuthSecurity:
    def test_pin_brute_force_blocks_after_3_attempts(self):
        auth = AuthService()
        pin = "1234"

        for _ in range(3):
            auth.verify_pin_correct(pin)  # Wrong PIN
        with pytest.raises(RateLimitExceeded):
            auth.verify_pin_correct("0000")

    @given(st.integers(min_value=0, max_value=9))
    def test_pin_only_accepts_4_digits(self, first_digit):
        """Property: PIN siempre debe ser de 4 dígitos"""
        auth = AuthService()
        pin = f"{first_digit}567"
        assert auth.validate_pin_format(pin) is False
```

### 2.2 Customers Service (CQRS + Property-Based)

**Tecnología:** pytest + pytest-asyncio + hypothesis + pydantic

**Cobertura objetivo:** 85%

**Casos de prueba:**
| Test ID | Descripción | Tipo | Prioridad |
|---------|-------------|------|-----------|
| CUST-001 | Debt limit enforcement | Property | Critical |
| CUST-002 | Payment cannot exceed debt | Property | Critical |
| CUST-003 | Debt decreases after payment | Property | Critical |
| CUST-004 | Customer identity immutability | Domain | High |
| CUST-005 | Event sourcing consistency | Integration | High |
| CUST-006 | Read model projection | Integration | Medium |

**Ejemplo - Property-Based Testing (hypothesis):**
```python
# tests/unit/test_customer_property.py
from hypothesis import given, strategies as st, settings
from decimal import Decimal
from src.domain.Customer import Customer

class TestCustomerProperty:
    @settings(max_examples=1000)
    @given(
        credit_limit=st.decimals(min_value=Decimal("100"), max_value=Decimal("100000")),
        payment_amount=st.decimals(min_value=Decimal("0.01"), max_value=Decimal("5000"))
    )
    def test_payment_never_creates_negative_debt(self, credit_limit, payment_amount):
        """Property: current_debt nunca debe ser negativo"""
        customer = Customer(id="C001", name="Test", phone="555", credit_limit=credit_limit)
        customer.add_debt(payment_amount, "Test debt")

        # Payment should never exceed debt
        if payment_amount <= customer.current_debt:
            customer.make_payment(payment_amount)

        assert customer.current_debt >= Decimal("0")

    @given(
        credit_limit=st.decimals(min_value=Decimal("1000"), max_value=Decimal("50000")),
        debt_amount=st.decimals(min_value=Decimal("500"), max_value=Decimal("40000"))
    )
    def test_debt_never_exceeds_credit_limit(self, credit_limit, debt_amount):
        """Property: debt <= credit_limit"""
        customer = Customer(id="C001", name="Test", phone="555", credit_limit=credit_limit)

        if debt_amount <= credit_limit:
            customer.add_debt(debt_amount, "Test debt")

        assert customer.current_debt <= customer.credit_limit
```

### 2.3 Sales Service (Integration + ACID)

**Tecnología:** pytest + pytest-asyncio + pytest-postgresql + factory-boy

**Cobertura objetivo:** 85%

**Casos de prueba:**
| Test ID | Descripción | Tipo | Prioridad |
|---------|-------------|------|-----------|
| SALE-001 | ACID transaction on complete | Integration | Critical |
| SALE-002 | Concurrent sale handling | Concurrency | Critical |
| SALE-003 | Item price calculation | Unit | High |
| SALE-004 | Tax calculation (MAD) | Unit | High |
| SALE-005 | Sale cancellation | Unit | Medium |
| SALE-006 | Inventory sync | Integration | Medium |

**Ejemplo - Test de transacción ACID:**
```python
# tests/integration/test_sale_transaction.py
import pytest
from decimal import Decimal
from src.domain.Sale import Sale
from src.domain SaleRepository import SaleRepository

@pytest.mark.integration
@pytest.mark.requires_db
class TestSaleTransaction:
    async def test_complete_sale_is_atomic(
        self, postgres_db: AsyncSession, sale_repo: SaleRepository
    ):
        """ACID: Sale se completa o rollback completo"""
        sale = Sale(id="S001", cashier_id="CASH123")
        sale.add_item(product_id="PROD1", quantity=1, price=Decimal("100.00"))

        # Inicio transacción
        async with postgres_db.begin():
            await sale_repo.save(sale)
            # Simula fallo en inventario
            raise RuntimeError("Inventory sync failed")

        # Verifica rollback
        remaining = await sale_repo.get("S001")
        assert remaining is None  # Transacción revertida
```

### 2.4 Inventory Service (Constraint Testing)

**Tecnología:** pytest + hypothesis + pytest-postgresql

**Cobertura objetivo:** 80%

**Casos de prueba:**
| Test ID | Descripción | Tipo | Prioridad |
|---------|-------------|------|-----------|
| INV-001 | Stock no puede ser negativo | Property | Critical |
| INV-002 | Concurrent stock adjustment | Concurrency | Critical |
| INV-003 | Product code uniqueness | Domain | High |
| INV-004 | Stock threshold alerts | Unit | Medium |
| INV-005 | Barcode format validation | Unit | Medium |

**Ejemplo - Constraint Testing:**
```python
# tests/unit/test_inventory_constraints.py
from hypothesis import given, strategies as st, settings
from decimal import Decimal

class TestInventoryConstraints:
    @settings(max_examples=500)
    @given(
        initial_stock=st.integers(min_value=0, max_value=10000),
        adjustment=st.integers(min_value=-1000, max_value=1000)
    )
    def test_stock_never_negative(self, initial_stock, adjustment):
        """Constraint: stock >= 0"""
        from src.domain.Stock import Stock

        stock = Stock(quantity=initial_stock)

        try:
            stock.adjust(adjustment)
            assert stock.quantity >= 0
        except ValueError:
            # Stock adjustment too negative
            assert adjustment < 0
            assert initial_stock + adjustment < 0
```

---

## 3. Tipos de Testing

### 3.1 Unit Tests (Domain Models)

```python
# tests/unit/domain/test_customer.py
def test_customer_creation():
    customer = Customer(id="C001", name="Ahmed", phone="0666123456", credit_limit=Decimal("5000"))
    assert customer.id == "C001"
    assert customer.current_debt == Decimal("0")

def test_add_debt_emits_event():
    customer = Customer(id="C001", name="Ahmed", phone="0666123456", credit_limit=Decimal("5000"))
    event = customer.add_debt(Decimal("500"), "Item compra")
    assert event.customer_id == "C001"
    assert event.amount == Decimal("500")
```

### 3.2 Integration Tests (Repository Adapters)

```python
# tests/integration/repository/test_postgres_adapter.py
@pytest.mark.integration
@pytest.mark.requires_db
async def test_customer_repository_save_and_load(postgres_db):
    repo = PostgresCustomerAdapter(postgres_db)
    customer = Customer(id="C001", name="Ahmed", phone="0666123456", credit_limit=Decimal("5000"))

    await repo.save(customer)
    loaded = await repo.get("C001")
    assert loaded.name == customer.name
```

### 3.3 Contract Tests

```python
# tests/contract/test_customer_api_contract.py
import pytest
import httpx
from pact import Consumer, Provider

pytestmark = pytest.mark.contract

@pytest.fixture(scope="module")
def pact():
    pact = Consumer("hanout-customers-service").has_pact_with(Provider("hanout-pos-gateway"))
    pact.given("customer exists").upon_receiving("a request for customer C001").with_request(
        "get", "/customers/C001"
    ).will_respond_with(200, body={
        "id": "C001",
        "name": "Ahmed Benmbarka",
        "credit_limit": 5000,
        "current_debt": 1250
    })
    return pact

def test_get_customer_contract(pact):
    (pact
     .given("customer C001 exists")
     .upon_receiving("GET /customers/C001")
     .with_request("get", "/customers/C001")
     .will_respond_with(200, body={"id": "C001", "name": "Ahmed Benmbarka"}))

    with pact:
        response = httpx.get("http://gateway/customers/C001")
        assert response.status_code == 200
```

### 3.4 Security Tests

```python
# tests/security/test_owasp_zap.py
import pytest
from zapv2 import ZAPv2

@pytest.mark.security
def test_authentication_sql_injection(zap_proxy):
    """OWASP ZAP test: SQL injection in login"""
    zap = ZAPv2(proxies={'http': 'http://localhost:8080', 'https': 'http://localhost:8080'})

    # Scan for SQL injection
    zap.spider.scan('http://auth-service/login')
    while int(zap.spider.status()) < 100:
        time.sleep(1)

    alerts = zap.core.alerts(baseurl='http://auth-service/login')
    sql_injection_alerts = [a for a in alerts if 'SQL Injection' in a['alert']]

    assert len(sql_injection_alerts) == 0, "SQL Injection vulnerabilities found"
```

---

## 4. Red-Green-Refactor por Dominio

### 4.1 Customer Context (FQRS)

```
RED Phase:
1. Escribir test para AddDebtCommand
   └─ Test debe fallar: no existe Customer.add_debt()

GREEN Phase:
2. Implementar mínimo código en Customer:
   └─ add_debt() que actualice current_debt

REFACTOR Phase:
3. Extraer DebtAdded como Domain Event
4. Agregar validación DebtLimitExceeded

Iterar para cada comportamiento...
```

**Ejemplo iterativo:**
```python
# RED: test_customer_creation.py
def test_customer_must_have_valid_credit_limit():
    """Given: Customer data
       When: credit_limit < 0
       Then: InvalidArgument error
    """
    with pytest.raises(InvalidArgument):
        Customer(id="C001", name="Test", phone="555", credit_limit=Decimal("-100"))

# GREEN: Customer.py
def __post_init__(self):
    if self.credit_limit < 0:
        raise InvalidArgument("Credit limit cannot be negative")
```

---

## 5. Property-Based Testing (Hypothesis)

### Configuración Hypothesis

```python
# tests/conftest.py
import pytest
from hypothesis import settings, Phase

# Register profile for CI
settings.register_profile("ci", max_examples=500, deadline=10000)
settings.register_profile("dev", max_examples=20, deadline=None)

@pytest.fixture(scope="session", autouse=True)
def hypothesis_configure():
    settings.load_profile("ci")
```

### Estrategias personalizadas

```python
# tests/strategies.py
from hypothesis.strategies import integers, decimals, text, builds

# Spanish phone format
spanish_phone = integers(min_value=500000000, max_value=999999999).map(lambda x: f"6{x:08d}")

# Dirhams amounts
dirhams_amount = decimals(
    min_value=Decimal("0.01"),
    max_value=Decimal("1000000"),
    places=2
).filter(lambda x: x > 0)

# MAD formatted
mad_amount = dirhams_amount.map(lambda x: f"{x:,.2f} MAD")

# Customer strategy
customer_strategy = builds(
    Customer,
    id=text(min_size=4, max_size=4, alphabet="C012"),
    name=text(min_size=1, max_size=100),
    phone=spanish_phone,
    credit_limit=dirhams_amount
)
```

---

## 6. Contract Testing

### Pact Integration

```yaml
# pact.yml (configuración)
pact:
  broker: https://pact-hanout.internal
  consumer: hanout-customers-service
  provider: hanout-pos-gateway
  pacts_dir: ./pacts
```

### Test de contrato CQRS

```python
# tests/contract/test_cqrs_event_contract.py
class TestCustomerEventContract:
    def test_customer_created_event_contract(self):
        """CustomerCreated event must match consumer expectations"""
        from pact import like, each_like

        expected = {
            "customer": {
                "id": "C001",
                "name": "Ahmed Benmbarka",
                "phone": "0666123456",
                "credit_limit": 5000.00
            },
            "event_metadata": {
                "event_id": pytest.UUID,
                "occurred_at": pytest.ISO8601,
                "correlation_id": pytest.UUID
            }
        }

        # Consumer expects this structure
        pact.given("customer created").will_receive_event(
            "CustomerCreated", expected
        )
```

---

## 7. Edge Cases & Concurrency

### 7.1 Race Condition Testing

```python
# tests/concurrency/test_race_conditions.py
import asyncio
import pytest
from src.domain.Customer import Customer

@pytest.mark.concurrency
class TestRaceConditions:
    @pytest.mark.asyncio
    async def test_concurrent_debt_addition(self):
        """Race condition: múltiples hilos agregan deuda simultáneamente"""
        customer = Customer(id="C001", name="Test", phone="555", credit_limit=Decimal("5000"))

        async def add_debt(amount):
            customer.add_debt(amount, "Test")

        # 5 operaciones concurrentes de 100 MAD cada una
        tasks = [add_debt(Decimal("100")) for _ in range(5)]
        await asyncio.gather(*tasks)

        # Resultado debe ser exactamente 500, no menos (race condition fix)
        assert customer.current_debt == Decimal("500")

    @pytest.mark.asyncio
    async def test_concurrent_payment_vs_add_debt(self):
        """Race: pago y agregar deuda al mismo tiempo"""
        customer = Customer(id="C001", name="Test", phone="555", credit_limit=Decimal("1000"))
        customer.add_debt(Decimal("500"), "Initial debt")

        async def add_debt():
            customer.add_debt(Decimal("200"), "More debt")

        async def make_payment():
            customer.make_payment(Decimal("100"))

        await asyncio.gather(add_debt(), make_payment())

        # Verificar consistencia
        assert customer.current_debt == Decimal("600")  # 500 + 200 - 100
        assert customer.current_debt >= Decimal("0")  # No negativo
```

### 7.2 Deadlock Detection

```python
# tests/concurrency/test_deadlock_prevention.py
import pytest
import threading
import time

class TestDeadlockPrevention:
    def test_no_deadlock_on_reservation_chain(self):
        """50% de los tests de concurrencia deben completar en < 5 segundos"""
        start = time.time()

        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(transfer_money, from_id, to_id)
                      for from_id, to_id in transfer_pairs]
            results = [f.result(timeout=5) for f in futures]

        elapsed = time.time() - start
        assert elapsed < 5.0, f"Possible deadlock: took {elapsed}s"
```

---

## 8. CI/CD Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [auth-service, customers-service, sales-service, inventory-service]
        python-version: ["3.11"]

    steps:
    - uses: actions/checkout@v4

    - name: Set up Python ${{ matrix.python-version }}
      uses: actions/setup-python@v5
      with:
        python-version: ${{ matrix.python-version }}

    - name: Cache dependencies
      uses: actions/cache@v4
      with:
        path: ~/.cache/pip
        key: ${{ runner.os }}-pip-${{ matrix.service }}-${{ hashFiles('**/requirements.txt') }}

    - name: Install dependencies
      run: |
        python -m pip install --upgrade pip
        pip install -r requirements.txt
        pip install pytest pytest-asyncio pytest-cov pytest-postgresql hypothesis pytest-cov

    - name: Run unit tests
      run: |
        pytest tests/unit --cov=src --cov-report=xml --cov-fail-under=85

    - name: Run integration tests
      run: |
        pytest tests/integration --cov=src --cov-report=xml

    - name: Run property-based tests
      run: |
        pytest tests/unit/test_*property*.py --hypothesis-profile=ci

    - name: Run security tests
      run: |
        bandit -r src -ll
        pytest tests/security -v

    - name: Run mutation testing
      run: |
        mutmut run --paths src/ --runner "pytest tests/unit"

    - name: Upload coverage
      uses: codecov/codecov-action@v4

  contract-test:
    needs: test
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: Run Pact tests
      run: pytest tests/contract --pact-broker-url=${{ secrets.PACT_BROKER_URL }}

  security-scan:
    needs: test
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: OWASP ZAP Scan
      uses: zaproxy/action-full-scan@v0.4.0
      with:
        target: http://localhost:8000
```

### Mutation Testing Config

```toml
# mutmut.conf.toml
[mutmut]
runner = ["pytest", "tests/unit"]
tests_dir = "tests/unit"
base_path = "."
exclude = ["tests/", "venv/", "build/", "dist/"]
runner_command = "pytest {test_file} {test_function}"
</mutation_config>
```

---

## 9. Coverage Configuration

### pytest.ini

```ini
# pytest.ini
[tool:pytest]
asyncio_mode = auto
testpaths = tests
python_files = test_*.py *_test.py
python_classes = Test*
python_functions = test_*
addopts = -v --tb=short --cov=src --cov-report=term-missing --cov-fail-under=85
filterwarnings =
    ignore::DeprecationWarning
    ignore::PendingDeprecationWarning

[coverage:run]
source = src
branch = true
omit = 
    */tests/*
    */venv/*
    */__pycache__/*
    */conftest.py
parallel = true

[coverage:report]
exclude_lines =
    pragma: no cover
    def __repr__
    raise NotImplementedError
    if TYPE_CHECKING:
    @abstractmethod

[coverage:html]
directory = htmlcov
```

### .coveragerc

```ini
# .coveragerc
[run]
branch = True
Source = src
omit = 
    */tests/*
    */venv/*
    */__pycache__/*

[paths]
source = 
    src
    */site-packages/hanout/

[report]
exclude_lines =
    pragma: no cover
    def __repr__
    raise NotImplementedError
    if TYPE_CHECKING:
    @abstractmethod
    @overload

fail_under = 85
show_missing = True
precision = 2

[html]
directory = htmlcov
```

---

## Apéndice: Estructura de Carpetas de Tests

```
tests/
├── conftest.py              # Fixtures globales
├── strategies.py            # Hypothesis strategies
├── unit/
│   ├── domain/
│   │   ├── test_customer.py
│   │   ├── test_sale.py
│   │   ├── test_inventory.py
│   │   └── test_auth.py
│   ├── application/
│   │   ├── test_commands.py
│   │   └── test_events.py
│   └── test_*property*.py   # Property-based tests
├── integration/
│   ├── repository/
│   │   ├── test_postgres_adapter.py
│   │   └── test_redis_cache.py
│   ├── test_event_sourcing.py
│   └── test_external_apis.py
├── contract/
│   ├── test_customer_api_contract.py
│   └── test_gateway_contract.py
├── security/
│   ├── test_owasp_zap.py
│   └── test_sql_injection.py
├── concurrency/
│   ├── test_race_conditions.py
│   └── test_deadlock_prevention.py
└── e2e/
    └── test_pos_flow.py
```