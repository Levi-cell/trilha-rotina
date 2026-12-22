# API pessoal do Trilha

Django 5.2 em Python 3.10 ou superior. O banco SQLite fica em arquivo próprio na mesma máquina da API. Há uma única conta, sem formulário de cadastro, sem administração web e sem cookies de autenticação. A instalação do aplicativo no celular precisa ter a credencial correspondente.

## Iniciar em desenvolvimento

No PyCharm, abra a pasta `projeto` e escolha o intérprete `../venv/Scripts/python.exe`. Para testar no Windows com uma credencial temporária, execute no PowerShell a partir de `Rotina - app`:

```powershell
$python = (Resolve-Path -LiteralPath 'venv/Scripts/python.exe').Path
Set-Location -LiteralPath 'projeto/server'
& $python -m pip install -r requirements.txt
$env:TRILHA_HOST = 'localhost,127.0.0.1'
$env:TRILHA_TOKEN = & $python -c "import secrets; print(secrets.token_urlsafe(32))"
$env:TRILHA_DB = Join-Path $env:TEMP 'trilha-dev.sqlite3'
& $python manage.py test
& $python manage.py migrate --noinput
& $python manage.py runserver 127.0.0.1:8013
```

O banco de teste do Django é descartável. O exemplo cria um banco de desenvolvimento separado para a execução local. O endereço `http://127.0.0.1:8013/health` retorna o estado da conexão após a migração.

## Operação na VM

Configure o processo Linux com um usuário próprio e um ambiente virtual isolado. Não copie o ambiente virtual do Windows. Instale as dependências de `requirements.txt` e defina as variáveis abaixo fora do repositório.

| Variável | Valor |
|---|---|
| `TRILHA_TOKEN` | Segredo pessoal de 32 bytes aleatórios em base64 URL sem preenchimento ou hexadecimal. Gere uma vez com `secrets.token_urlsafe(32)` ou `secrets.token_hex(32)` e preserve entre reinícios. |
| `TRILHA_DB` | Caminho absoluto do arquivo SQLite. A pasta precisa existir e aceitar escrita pelo usuário do processo, inclusive para o diário de transações. Mantenha a pasta separada dos arquivos públicos e do código. |
| `TRILHA_HOST` | Nome DNS ou IPv4 autorizado sem porta ou protocolo. Separe múltiplos valores por vírgula, se necessário. |

A partir da pasta `server`, com o ambiente Linux ativo e as variáveis carregadas, execute as migrações. Um exemplo de processo atrás de um proxy HTTPS na mesma máquina é:

```sh
python manage.py migrate --noinput
gunicorn --workers 1 --bind 127.0.0.1:8013 trilha.wsgi:application
```

Ajuste a porta ao serviço de implantação do Trilha. O proxy precisa preservar os cabeçalhos `Host` e `Authorization`. Use HTTPS para todas as requisições externas e evite registrar autenticação ou corpos das requisições em logs. O diretório persistente e a credencial devem sobreviver às atualizações. Para fazer uma cópia local consistente enquanto a aplicação está em uso, utilize a operação `backup` de uma conexão SQLite e mantenha a cópia fora do diretório público.

## Contrato do aplicativo

- `GET /health` testa a leitura da tabela de check-ins. Retorna 200 ou 503 sem revelar progresso.
- `GET /api/state` retorna as conclusões por data, por exemplo `{"done":{"2027-01-03":["simulado"]}}`. No primeiro uso, retorna `{"done":{}}`.
- `POST /api/check` recebe `{"date":"2027-01-03","id":"simulado","done":true}`. A resposta `{"ok":true}` vem após a confirmação da transação. Use `false` para desfazer. A mesma data e o mesmo identificador só podem gerar uma conclusão.
- As duas rotas de dados usam `Authorization: Bearer <credencial>`. O POST exige `Content-Type: application/json`. A data segue o calendário da rotina no formato `AAAA-MM-DD`. Identificadores têm de 1 a 80 letras minúsculas ASCII, algarismos ou hífens.
- Erros 400, 413 e 415 indicam problemas nos dados enviados. Erro 401 indica credencial ausente ou inválida. Erro 503 indica indisponibilidade temporária. Reenvie apenas o estado desejado mais recente de cada tarefa quando a conexão voltar.
