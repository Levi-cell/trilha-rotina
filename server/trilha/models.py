from django.db import models


class CheckIn(models.Model):
    """Uma linha representa uma tarefa concluída em um dia da rotina."""

    day = models.DateField()
    task = models.CharField(max_length=80)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["day", "task"], name="one_check_per_day")
        ]
