package com.addtocalendar

import com.facebook.react.bridge.ReactApplicationContext

class AddToCalendarModule(reactContext: ReactApplicationContext) :
  NativeAddToCalendarSpec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeAddToCalendarSpec.NAME
  }
}
