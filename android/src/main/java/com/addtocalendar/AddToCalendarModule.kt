package com.addtocalendar

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.provider.CalendarContract
import android.provider.CalendarContract.Events
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap

class AddToCalendarModule(reactContext: ReactApplicationContext) :
  NativeAddToCalendarSpec(reactContext) {

  private var pendingPromise: Promise? = null

  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQUEST_CODE) return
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

    val description = listOfNotNull(event.optString("notes"), event.optString("url"))
      .joinToString("\n\n")

    val intent = Intent(Intent.ACTION_INSERT, Events.CONTENT_URI).apply {
      putExtra(Events.TITLE, event.getString("title"))
      putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, event.getDouble("startDate").toLong())
      putExtra(CalendarContract.EXTRA_EVENT_END_TIME, event.getDouble("endDate").toLong())
      putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, event.hasKey("allDay") && event.getBoolean("allDay"))
      event.optString("location")?.let { putExtra(Events.EVENT_LOCATION, it) }
      if (description.isNotEmpty()) putExtra(Events.DESCRIPTION, description)
    }

    try {
      pendingPromise = promise
      activity.startActivityForResult(intent, REQUEST_CODE)
    } catch (e: ActivityNotFoundException) {
      pendingPromise = null
      promise.reject("E_NO_CALENDAR_APP", "No calendar app available", e)
    }
  }

  override fun invalidate() {
    reactApplicationContext.removeActivityEventListener(activityListener)
    super.invalidate()
  }

  private fun ReadableMap.optString(key: String) = if (hasKey(key) && !isNull(key)) getString(key) else null

  companion object {
    const val NAME = NativeAddToCalendarSpec.NAME
    private const val REQUEST_CODE = 4242
  }
}
