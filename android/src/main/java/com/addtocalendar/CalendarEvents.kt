package com.addtocalendar

import android.content.ContentProviderOperation
import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.provider.CalendarContract.Reminders
import com.facebook.react.bridge.ReadableMap
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private fun ReadableMap.has(key: String) = hasKey(key) && !isNull(key)

internal val ReadableMap.allDay get() = has("allDay") && getBoolean("allDay")

internal fun ReadableMap.optString(key: String) = if (has(key)) getString(key) else null

internal fun ReadableMap.alarms(): List<Int> =
  if (has("alarms")) getArray("alarms")!!.toArrayList().map { (it as Number).toInt() } else emptyList()

/** Builds an RFC 5545 rule, e.g. `FREQ=WEEKLY;INTERVAL=2;COUNT=5`. */
internal fun ReadableMap.rrule(): String? {
  if (!has("recurrence")) return null
  val recurrence = getMap("recurrence")!!
  return buildList {
    add("FREQ=${recurrence.getString("frequency")!!.uppercase()}")
    if (recurrence.has("interval")) add("INTERVAL=${recurrence.getInt("interval")}")
    if (recurrence.has("occurrences")) add("COUNT=${recurrence.getInt("occurrences")}")
    if (recurrence.has("endDate")) add("UNTIL=${formatUntil(recurrence.getDouble("endDate").toLong(), allDay)}")
  }.joinToString(";")
}

internal fun ReadableMap.description() =
  listOfNotNull(optString("notes"), optString("url")).joinToString("\n\n").ifEmpty { null }

/** Inserts `events` and their reminders into the calendar, and returns the event ids. */
internal fun ContentResolver.insertEvents(calendarId: Long, events: List<ReadableMap>): List<String> {
  val operations = ArrayList<ContentProviderOperation>()
  val eventIndexes = events.map { event ->
    val index = operations.size
    operations += ContentProviderOperation.newInsert(Events.CONTENT_URI)
      .withValues(event.toValues(calendarId))
      .build()
    event.alarms().forEach { minutes ->
      operations += ContentProviderOperation.newInsert(Reminders.CONTENT_URI)
        .withValueBackReference(Reminders.EVENT_ID, index)
        .withValue(Reminders.MINUTES, minutes)
        .withValue(Reminders.METHOD, Reminders.METHOD_ALERT)
        .build()
    }
    index
  }
  val results = applyBatch(CalendarContract.AUTHORITY, operations)
  return eventIndexes.map { results[it].uri!!.lastPathSegment!! }
}

/** Deletes the events with these ids, ignoring unknown ones. */
internal fun ContentResolver.deleteEvents(ids: List<Long>) {
  val operations = ids.map {
    ContentProviderOperation.newDelete(ContentUris.withAppendedId(Events.CONTENT_URI, it)).build()
  }
  applyBatch(CalendarContract.AUTHORITY, ArrayList(operations))
}

internal data class CalendarInfo(val id: Long, val title: String, val color: Int, val account: String)

/** Returns the visible calendars the app can write to, the primary ones first. */
internal fun ContentResolver.writableCalendars(): List<CalendarInfo> =
  query(
    Calendars.CONTENT_URI,
    arrayOf(Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.CALENDAR_COLOR, Calendars.ACCOUNT_NAME),
    "${Calendars.CALENDAR_ACCESS_LEVEL} >= ? AND ${Calendars.VISIBLE} = 1",
    arrayOf(Calendars.CAL_ACCESS_CONTRIBUTOR.toString()),
    "${Calendars.IS_PRIMARY} DESC"
  )?.use { cursor ->
    generateSequence {
      if (!cursor.moveToNext()) return@generateSequence null
      CalendarInfo(cursor.getLong(0), cursor.getString(1).orEmpty(), cursor.getInt(2), cursor.getString(3).orEmpty())
    }.toList()
  }.orEmpty()

private fun ReadableMap.toValues(calendarId: Long) = ContentValues().apply {
  var start = getDouble("startDate").toLong()
  var end = getDouble("endDate").toLong()
  // All-day events must start and end at UTC midnight, the end being exclusive.
  if (allDay) {
    start = utcMidnight(start)
    end = utcMidnight(end) + DAY_IN_MILLIS
  }

  put(Events.CALENDAR_ID, calendarId)
  put(Events.TITLE, getString("title"))
  put(Events.DTSTART, start)
  // Recurring events need a duration instead of an end date.
  val rrule = rrule()
  if (rrule == null) {
    put(Events.DTEND, end)
  } else {
    put(Events.RRULE, rrule)
    put(Events.DURATION, if (allDay) "P${(end - start) / DAY_IN_MILLIS}D" else "P${(end - start) / 1000}S")
  }
  put(Events.ALL_DAY, if (allDay) 1 else 0)
  put(Events.HAS_ALARM, if (alarms().isEmpty()) 0 else 1)
  put(Events.EVENT_TIMEZONE, if (allDay) "UTC" else optString("timeZone") ?: TimeZone.getDefault().id)
  optString("location")?.let { put(Events.EVENT_LOCATION, it) }
  description()?.let { put(Events.DESCRIPTION, it) }
}

/** Converts a local timestamp to the UTC midnight of the same calendar day. */
private fun utcMidnight(time: Long): Long {
  val local = Calendar.getInstance().apply { timeInMillis = time }
  return Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
    clear()
    set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH))
  }.timeInMillis
}

private fun formatUntil(time: Long, allDay: Boolean): String {
  if (allDay) return SimpleDateFormat("yyyyMMdd", Locale.US).format(Date(time))
  return SimpleDateFormat("yyyyMMdd'T'HHmmss'Z'", Locale.US)
    .apply { timeZone = TimeZone.getTimeZone("UTC") }
    .format(Date(time))
}

private const val DAY_IN_MILLIS = 24 * 60 * 60 * 1000L
