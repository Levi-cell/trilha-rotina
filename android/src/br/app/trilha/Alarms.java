package br.app.trilha;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/** Mantém no sistema apenas o próximo aviso da rotina e o fim do Pomodoro. */
public final class Alarms extends BroadcastReceiver {
    private static final String ROUTINE = "trilha.rotina";
    private static final String FOCUS = "trilha.foco";
    private static final String NEXT = "alarm.next";
    private static final String LAST = "alarm.last";
    private static final String SHOWN_ID = "alarm.shownId";
    private static final String SHOWN_DAY = "alarm.shownDay";
    private static final String TIMER = "alarm.timer";
    private static final int REMINDER_ID = 410;
    private static final int FOCUS_ID = 411;
    private static final long MINUTE = 60_000L;
    private static final LocalDate FIRST_EXAM = LocalDate.of(2027, 1, 3);
    private static JSONArray tasks;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("trilha", Context.MODE_PRIVATE);
    }

    private static boolean enabled(Context context) {
        return prefs(context).getBoolean("notifications", false)
                && (Build.VERSION.SDK_INT < 33
                    || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                       == PackageManager.PERMISSION_GRANTED)
                && context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    private static void arm(Context context, String action, long when) {
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        Intent intent = new Intent(context, Alarms.class).setAction(action);
        PendingIntent pi = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE);
        if (when <= 0) {
            manager.cancel(pi);
            return;
        }
        // Sem solicitar acesso especial. A entrega pode atrasar no modo de economia.
        if (Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()) {
            try {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
                return;
            } catch (SecurityException ignored) {
                // A permissão pode mudar entre a consulta e o agendamento.
            }
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
    }

    private static void notifyUser(Context context, boolean focus, String title,
                                   String message, long timeout) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        String channel = focus ? FOCUS : ROUTINE;
        manager.createNotificationChannel(new NotificationChannel(channel,
                focus ? "Fim do Pomodoro" : "Atividades da rotina",
                focus ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT));
        Intent launch = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, channel)
                .setSmallIcon(R.drawable.ic_notify)
                .setColor(0xff139b81)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(open)
                .setContentTitle(title)
                .setContentText(message)
                .setStyle(new Notification.BigTextStyle().bigText(message))
                .setAutoCancel(true)
                .setTimeoutAfter(timeout)
                .build();
        try {
            manager.notify(focus ? FOCUS_ID : REMINDER_ID, notification);
        } catch (SecurityException ignored) {
            // A permissão de notificação foi revogada.
        }
    }

    private static JSONArray routine(Context context) throws IOException, JSONException {
        if (tasks == null) {
            try (InputStream in = context.getAssets().open("rotina.json")) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[4096];
                int n;
                while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                tasks = new JSONArray(new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
        }
        return tasks;
    }

    private static boolean occurs(String rule, LocalDate day) {
        switch (rule) {
            case "daily": return true;
            case "weekday": return day.getDayOfWeek().getValue() <= 5;
            case "saturday": return day.getDayOfWeek() == DayOfWeek.SATURDAY;
            case "fortnight":
                return !day.isBefore(FIRST_EXAM) && ChronoUnit.DAYS.between(FIRST_EXAM, day) % 14 == 0;
            default: return false;
        }
    }

    public static synchronized void schedule(Context context) {
        SharedPreferences store = prefs(context);
        if (!enabled(context)) {
            store.edit().remove(NEXT).remove(SHOWN_DAY).remove(SHOWN_ID).apply();
            arm(context, ROUTINE, 0);
            arm(context, FOCUS, 0);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            manager.cancel(REMINDER_ID);
            manager.cancel(FOCUS_ID);
            return;
        }
        try {
            long now = System.currentTimeMillis();
            ZoneId zone = ZoneId.systemDefault();
            LocalDate today = LocalDate.now(zone);
            String shown = store.getString(SHOWN_ID, "");
            String shownDay = store.getString(SHOWN_DAY, "");
            if (!shown.isEmpty() && (!today.toString().equals(shownDay)
                    || MainActivity.completed(context, shownDay, shown))) {
                context.getSystemService(NotificationManager.class).cancel(REMINDER_ID);
                store.edit().remove(SHOWN_DAY).remove(SHOWN_ID).apply();
            }
            long expected = store.getLong(NEXT, 0);
            long sent = store.getLong(LAST, 0);
            JSONArray list = routine(context);
            long next = Long.MAX_VALUE;
            long dueAt = 0, expires = 0;
            JSONObject due = null;
            // Se o Android atrasar a entrega, mostre só a atividade ainda em curso.
            // Ao ativar lembretes, não dispare avisos retroativos.
            for (int offset = 0; offset < 2 && next == Long.MAX_VALUE; offset++) {
                LocalDate day = today.plusDays(offset);
                for (int i = 0; i < list.length(); i++) {
                    JSONObject task = list.getJSONObject(i);
                    String rule = task.getString("days");
                    if (!occurs(rule, day)) continue;
                    boolean exam = "fortnight".equals(rule);
                    LocalTime start = exam ? LocalTime.of(8, 30) : LocalTime.parse(task.getString("start"));
                    long at = day.atTime(start).atZone(zone).toInstant().toEpochMilli();
                    if (at == sent || at >= next) continue;
                    if (at > now) {
                        if (!MainActivity.completed(context, day.toString(), task.getString("id"))) next = at;
                    } else if (expected > 0 && at >= expected && at > dueAt) {
                        LocalTime finish = exam ? LocalTime.NOON : LocalTime.parse(task.getString("end"));
                        long until = day.plusDays(finish.isAfter(start) ? 0 : 1)
                                .atTime(finish).atZone(zone).toInstant().toEpochMilli();
                        if (now < until && !MainActivity.completed(context, day.toString(), task.getString("id"))) {
                            due = task;
                            dueAt = at;
                            expires = until;
                        }
                    }
                }
            }
            if (due != null) {
                boolean exam = "fortnight".equals(due.getString("days"));
                String message = exam ? "Hoje é dia de simulado. Escolha o horário conforme o edital."
                        : due.getString("start") + " – " + due.getString("end") + "  " + due.optString("detail");
                notifyUser(context, false, due.getString("title"), message, expires - now);
                store.edit().putLong(LAST, dueAt).putString(SHOWN_DAY, today.toString())
                        .putString(SHOWN_ID, due.getString("id")).apply();
            }
            long target = next == Long.MAX_VALUE ? 0 : next;
            store.edit().putLong(NEXT, target).apply();
            arm(context, ROUTINE, target);
        } catch (IOException | JSONException | java.time.DateTimeException e) {
            Log.e("Trilha", "Não foi possível agendar a rotina", e);
        }
    }

    /** O instante final é persistido para recuperar o Pomodoro após reinicialização. */
    public static synchronized void timer(Context context, long epochMillis) {
        prefs(context).edit().putLong(TIMER, Math.max(0L, epochMillis)).apply();
        context.getSystemService(NotificationManager.class).cancel(FOCUS_ID);
        restoreTimer(context);
    }

    private static void restoreTimer(Context context) {
        SharedPreferences store = prefs(context);
        long when = store.getLong(TIMER, 0);
        long now = System.currentTimeMillis();
        boolean allow = enabled(context);
        arm(context, FOCUS, allow && when > now ? when : 0);
        if (when > 0 && when <= now) {
            store.edit().remove(TIMER).apply();
            if (allow && now - when < 30 * MINUTE) {
                notifyUser(context, true, "Pomodoro concluído",
                        "Hora de voltar à Trilha e registrar seu progresso.", 30 * MINUTE);
            }
        }
    }

    public static synchronized void restore(Context context) {
        schedule(context);
        restoreTimer(context);
    }

    @Override public void onReceive(Context context, Intent intent) {
        restore(context);
    }
}
