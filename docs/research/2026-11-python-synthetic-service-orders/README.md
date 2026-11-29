# Análise de registros de manutenção com Python — demonstração 100% sintética
**OPSPECTA | Nota técnica reproduzível | 09/11/2026**

> Este é um experimento de simulação. Não contém dados de clientes, hospitais, pacientes, equipamentos ou fabricantes reais. Não é publicação revisada por pares nem validação comercial/clinica da OPSPECTA.

## Objetivo e método
Demonstrar um procedimento transparente para (a) identificar campos incompletos, (b) medir o intervalo registrado entre abertura e fechamento de ordens de serviço e (c) sinalizar *candidatos* a reincidência para revisão humana. O script anexo `analise_logs_sinteticos.py` usa Python 3.10+ e apenas a biblioteca padrão. Gera 100 ordens de serviço fictícias de 20 ativos artificiais com semente determinística `20261109`. Nenhum contato com equipamentos ou modelos externos.

A regra ilustrativa de reincidência considera **pares consecutivos por ativo** cuja categoria de ocorrência é igual e cujo intervalo entre as respectivas aberturas é de até 30 dias. Isso **não confirma uma mesma causa-raiz**, nem que uma peça foi trocada indevidamente.

## Resultados da simulação
| Métrica | Valor exclusivamente sintético |
|---|---:|
| Ordens de serviço | 100 |
| Campo `action` propositalmente vazio | 8 (8,0%) |
| Duração média abertura–fechamento | 27,7 horas |
| Pares candidatos a reincidência | 16 |
| Categorias | communication 18, configuration 21, power 15, sensor 21, software 25 |

Os números foram obtidos pela execução do script e **não são indicadores de campo, clientes ou hospitais**. O intervalo abertura–fechamento não corresponde necessariamente ao tempo de reparo (MTTR): inclui períodos que não são separados na base sintética.

## Reproduzir
Salve o arquivo `analise_logs_sinteticos.py` ao lado desta nota e execute:

```bash
python analise_logs_sinteticos.py
```

O programa cria `os_sinteticas.csv` e imprime métricas. Colunas: `order_id`, `asset_id`, `opened_at`, `closed_at`, `category`, `action`. Os dados são gerados, não extraídos.

## Cruzamento de logs de eventos com as ordens de serviço (29/11/2026)

**Pergunta.** Conhecer o identificador do ativo e a hora de um evento basta para vinculá-lo a uma única OS? Para isolar essa questão, o exemplo gera em memória um log com um evento 30 minutos após a abertura de cada OS e um controle negativo de um ativo sem OS. Nenhum evento vem de equipamento de campo. O identificador da OS de origem só participa da validação; a busca usa exclusivamente ativo e horário. A janela inclui a abertura e exclui o instante de fechamento.

Depois de executar o gerador acima, salve o trecho como `vincular.py` ao lado do CSV e execute `python vincular.py` (Python 3.10+, sem bibliotecas externas):

```python
import csv
from datetime import datetime, timedelta
from pathlib import Path
from collections import Counter

with Path(__file__).with_name("os_sinteticas.csv").open(encoding="utf-8") as f:
    orders = [(r["order_id"], r["asset_id"], datetime.fromisoformat(r["opened_at"]),
               datetime.fromisoformat(r["closed_at"])) for r in csv.DictReader(f)]
assert len(orders) == len({o[0] for o in orders}) == 100
# Relógio sintético comum. Eventos com origem conhecida apenas para validação.
events = [(asset, start + timedelta(minutes=30), oid) for oid, asset, start, end in orders]
events.append(("SYN-SEM-OS", orders[0][2], None))
counts = Counter()
for asset, time, origin in events:
    candidates = [oid for oid, a, start, end in orders if a == asset and start <= time < end]
    assert origin in candidates if origin is not None else not candidates
    counts["sem vínculo" if not candidates else "único" if len(candidates) == 1 else "ambíguo"] += 1
print(dict(sorted(counts.items())))
```

**Resultado reproduzido:** 98 eventos com vínculo único, 2 ambíguos e 1 sem vínculo (101 no total). Os dois ambíguos caíram em janelas sobrepostas do mesmo ativo; o controle negativo ficou sem vínculo. A aplicação operacional é separar vínculos ambíguos para revisão em vez de atribuir silenciosamente um alerta à primeira OS encontrada. Vínculo temporal, mesmo único, não é evidência de causa da falha.

**Limites do ensaio:** o log foi construído a partir das próprias OS para testar a regra, não para medir sua acurácia em campo. Os relógios estão alinhados por construção, sem atrasos, fusos conflitantes, perda de eventos ou erros de inventário. Não extrapolar as proporções observadas para uma frota real. O teste não exige texto livre, números de série reais, identificadores de pacientes ou arquivos de fabricantes.

## Limites e próxima validação
Dados reais demandariam autorização, governança de acesso, minimização de informações, segregação entre organizações, alinhamento sobre conceitos de SLA e análise de confidencialidade/transferências internacionais. Registros duplicados, mudanças de identificação do ativo e descrições genéricas podem produzir falsos candidatos a reincidência. Conclusões técnicas requerem revisão por profissional qualificado; nenhuma recomendação de intervenção física ou clínica é gerada.

Próximo experimento: comparar a regra com revisão cega de técnicos responsáveis e medir precisão, falsos positivos e falsos negativos, sempre em conjunto licitamente disponibilizado e autorizado. O resultado atual **não permite alegar economia, menos falhas ou superioridade frente a plataformas de fabricantes**.

## Referências de contexto
- WHO. *Medical equipment maintenance programme overview* (2011). https://iris.who.int/handle/10665/44587
- WHO. *Introduction to medical equipment inventory management* (2011). https://iris.who.int/handle/10665/44588
- NIST. *AI Risk Management Framework (AI RMF 1.0)* (2023). https://doi.org/10.6028/NIST.AI.100-1

**Natureza editorial:** nota técnica aberta em repositório de código, não artigo de periódico ou publicação revisada por pares.
