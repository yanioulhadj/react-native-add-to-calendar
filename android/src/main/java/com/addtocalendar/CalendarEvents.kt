package com.addtocalendar

import android.content.ContentProviderOperation
import android.content.ContentResolver
import android.content.ContentValues
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import com.facebook.react.bridge.ReadableMap
import java.util.Calendar
import java.util.TimeZone

internal val ReadableMap.allDay get() = hasKey("allDay") && getBoolean("allDay")

internal fun ReadableMap.optString(key: String) = if (hasKey(key) && !isNull(key)) getString(key) else null

internal fun ReadableMap.description() =
  listOfNotNull(optString("notes"), optString("url")).joinToString("\n\n").ifEmpty { null }

/** Inserts `events` into the calendar and returns their ids. */
internal fun ContentResolver.insertEvents(calendarId: Long, events: List<ReadableMap>): List<String> {
  val operations = events.map {
    ContentProviderOperation.newInsert(Events.CONTENT_URI).withValues(it.toValues(calendarId)).build()
  }
  return applyBatch(CalendarContract.AUTHORITY, ArrayList(operations)).map { it.uri!!.lastPathSegment!! }
}

/** Returns the primary visible calendar the app can write to. */
internal fun ContentResolver.findWritableCalendar(): Long? =
  query(
    Calendars.CONTENT_URI,
    arrayOf(Calendars._ID),
    "${Calendars.CALENDAR_ACCESS_LEVEL} >= ? AND ${Calendars.VISIBLE} = 1",
    arrayOf(Calendars.CAL_ACCESS_CONTRIBUTOR.toString()),
    "${Calendars.IS_PRIMARY} DESC"
  )?.use { if (it.moveToFirst()) it.getLong(0) else null }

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
  put(Events.DTEND, end)
  put(Events.ALL_DAY, if (allDay) 1 else 0)
  put(Events.EVENT_TIMEZONE, if (allDay) "UTC" else TimeZone.getDefault().id)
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

private const val DAY_IN_MILLIS = 24 * 60 * 60 * 1000L
