package com.addtocalendar

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.CalendarContract
import android.provider.CalendarContract.Events
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.PermissionAwareActivity

class AddToCalendarModule(reactContext: ReactApplicationContext) :
  NativeAddToCalendarSpec(reactContext) {

  private var pendingPromise: Promise? = null

  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != EDITOR_REQUEST_CODE) return
      // Calendar apps do not report whether the event was saved.
      pendingPromise?.resolve(Arguments.createMap().apply { putString("action", "unknown") })
      pendingPromise = null
    }
  }

  init {
    reactContext.addActivityEventListener(activityListener)
  }

  override fun presentEventEditor(event: ReadableMap, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
      ?: return promise.reject("E_NO_ACTIVITY", "No activity to present the editor")
    if (pendingPromise != null) {
      return promise.reject("E_BUSY", "An event editor is already presented")
    }

    val intent = Intent(Intent.ACTION_INSERT, Events.CONTENT_URI).apply {
      putExtra(Events.TITLE, event.getString("title"))
      putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, event.getDouble("startDate").toLong())
      putExtra(CalendarContract.EXTRA_EVENT_END_TIME, event.getDouble("endDate").toLong())
      putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, event.allDay)
      event.optString("location")?.let { putExtra(Events.EVENT_LOCATION, it) }
      event.description()?.let { putExtra(Events.DESCRIPTION, it) }
      event.rrule()?.let { putExtra(Events.RRULE, it) }
      event.optString("timeZone")?.let { putExtra(Events.EVENT_TIMEZONE, it) }
    }

    try {
      pendingPromise = promise
      activity.startActivityForResult(intent, EDITOR_REQUEST_CODE)
    } catch (e: ActivityNotFoundException) {
      pendingPromise = null
      promise.reject("E_NO_CALENDAR_APP", "No calendar app available", e)
    }
  }

  // Android has no write-only access, so `access` is ignored.
  override fun requestPermission(access: String, promise: Promise) {
    if (hasPermissions()) return promise.resolve("granted")
    val activity = reactApplicationContext.currentActivity as? PermissionAwareActivity
      ?: return promise.reject("E_NO_ACTIVITY", "No activity to request the permission")

    activity.requestPermissions(PERMISSIONS, PERMISSION_REQUEST_CODE) { requestCode, _, results ->
      if (requestCode != PERMISSION_REQUEST_CODE) return@requestPermissions false
      val granted = results.isNotEmpty() && results.all { it == PackageManager.PERMISSION_GRANTED }
      promise.resolve(if (granted) "granted" else "denied")
      true
    }
  }

  override fun getCalendars(promise: Promise) {
    if (!hasPermissions()) {
      return promise.reject("E_PERMISSION_DENIED", "Calendar access denied")
    }
    val calendars = Arguments.createArray()
    reactApplicationContext.contentResolver.writableCalendars().forEachIndexed { index, calendar ->
      calendars.pushMap(Arguments.createMap().apply {
        putString("id", calendar.id.toString())
        putString("title", calendar.title)
        putString("color", "#%06X".format(calendar.color and 0xFFFFFF))
        putString("account", calendar.account)
        putBoolean("isDefault", index == 0)
      })
    }
    promise.resolve(calendars)
  }

  override fun addEvents(events: ReadableArray, calendarId: String?, promise: Promise) {
    if (!hasPermissions()) {
      return promise.reject("E_PERMISSION_DENIED", "Calendar access denied")
    }
    val resolver = reactApplicationContext.contentResolver
    val calendars = resolver.writableCalendars()
    val calendar = if (calendarId == null) {
      calendars.firstOrNull() ?: return promise.reject("E_NO_CALENDAR", "No writable calendar")
    } else {
      calendars.find { it.id.toString() == calendarId }
        ?: return promise.reject("E_CALENDAR_NOT_FOUND", "No writable calendar with this id")
    }
    try {
      val maps = (0 until events.size()).map { events.getMap(it)!! }
      val ids = resolver.insertEvents(calendar.id, maps)
      promise.resolve(Arguments.fromList(ids))
    } catch (e: Exception) {
      promise.reject("E_SAVE_FAILED", e.message, e)
    }
  }

  override fun removeEvents(ids: ReadableArray, promise: Promise) {
    if (!hasPermissions()) {
      return promise.reject("E_PERMISSION_DENIED", "Calendar access denied")
    }
    try {
      val eventIds = ids.toArrayList().mapNotNull { (it as? String)?.toLongOrNull() }
      reactApplicationContext.contentResolver.deleteEvents(eventIds)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_SAVE_FAILED", e.message, e)
    }
  }

  override fun invalidate() {
    reactApplicationContext.removeActivityEventListener(activityListener)
    super.invalidate()
  }

  private fun hasPermissions() = PERMISSIONS.all {
    reactApplicationContext.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
  }

  companion object {
    const val NAME = NativeAddToCalendarSpec.NAME
    private const val EDITOR_REQUEST_CODE = 4242
    private const val PERMISSION_REQUEST_CODE = 4243
    private val PERMISSIONS = arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR)
  }
}
