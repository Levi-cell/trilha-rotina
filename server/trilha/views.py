from datetime import date
from functools import wraps
import json
import re

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.db import DatabaseError, transaction
from django.http import JsonResponse
from django.utils.crypto import constant_time_compare
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .models import CheckIn


def error(message, status=400):
    return JsonResponse({"ok": False, "error": message}, status=status)


def authenticated(view):
    @wraps(view)
    def validate(request):
        supplied = request.headers.get("Authorization", "")
        if not constant_time_compare(supplied, "Bearer " + settings.TRILHA_TOKEN):
            response = error("Credencial inválida.", 401)
            response["WWW-Authenticate"] = "Bearer"
            return response
        try:
            return view(request)
        except DatabaseError:
            return error("Banco temporariamente indisponível.", 503)

    return validate


@never_cache
@require_GET
def health(request):
    try:
        CheckIn.objects.exists()
    except DatabaseError:
        return JsonResponse({"ok": False}, status=503)
    return JsonResponse({"ok": True})


@never_cache
@require_GET
@authenticated
def state(request):
    done = {}
    records = CheckIn.objects.order_by("day", "task").values_list("day", "task")
    for day, task in records.iterator():
        done.setdefault(day.isoformat(), []).append(task)
    return JsonResponse({"done": done})


# Apenas Bearer no cabeçalho. Nenhuma credencial é lida de cookie ou parâmetros de URL.
@csrf_exempt
@never_cache
@require_POST
@authenticated
def check(request):
    if request.content_type != "application/json":
        return error("Envie JSON.", 415)
    try:
        payload = json.loads(request.body.decode("utf-8"))
    except RequestDataTooBig:
        return error("Requisição muito grande.", 413)
    except (ValueError, RecursionError):
        return error("JSON inválido.")
    if not isinstance(payload, dict) or set(payload) != {"date", "id", "done"}:
        return error("Informe date, id e done.")
    task, iso, done = payload["id"], payload["date"], payload["done"]
    if not isinstance(task, str) or not re.fullmatch(r"[a-z0-9-]{1,80}", task):
        return error("Identificador de tarefa inválido.")
    if not isinstance(done, bool):
        return error("O campo done precisa ser booleano.")
    try:
        day = date.fromisoformat(iso)
        if day.isoformat() != iso:
            raise ValueError
    except (ValueError, TypeError):
        return error("Informe a data no formato AAAA-MM-DD.")

    # O cliente manda o estado desejado. Reenviar a mesma operação após queda
    # de rede não duplica o progresso nem inverte o estado.
    with transaction.atomic():
        if done:
            CheckIn.objects.get_or_create(day=day, task=task)
        else:
            CheckIn.objects.filter(day=day, task=task).delete()
    return JsonResponse({"ok": True})
