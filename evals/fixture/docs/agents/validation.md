---
source: package.json (não há CI)
setup: ''
format: ''
lint: 'npm run lint'
typecheck: ''
test: 'npm test'
test_focused: 'node --test {path}'
integration: ''
build: ''
security: ''
services: ''
order: [lint, test]
baseline:
  measured_at: 2026-01-10
  status: green
  durations_s: { lint: 1, test: 1 }
---

# Validação

Sem dependências para instalar. Todos os testes são locais e rápidos.

## Testes instáveis conhecidos

Nenhum conhecido.
