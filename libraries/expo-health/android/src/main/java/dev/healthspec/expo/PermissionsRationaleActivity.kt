package dev.healthspec.expo

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.util.Log

/**
 * Opens the app's privacy policy when Health Connect asks for it: from the permission screen's link
 * (`androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE` up to Android 13, the `VIEW_PERMISSION_USAGE` alias from
 * Android 14). Health Connect grants health permissions only to apps that can show one, and Android 16 revokes them
 * otherwise.
 *
 * The config plugin declares this activity and the URL (`privacyPolicyUrl`) only when the app sets one.
 */
class PermissionsRationaleActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val url = privacyPolicyUrl()
    if (url == null) {
      Log.w(TAG, "no $META_PRIVACY_POLICY_URL meta-data; set privacyPolicyUrl in the @healthspec/expo config plugin")
    } else {
      try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE))
      } catch (e: ActivityNotFoundException) {
        Log.w(TAG, "no app can open $url", e)
      }
    }
    finish()
  }

  private fun privacyPolicyUrl(): String? =
    try {
      val info = packageManager.getApplicationInfo(packageName, PackageManager.GET_META_DATA)
      info.metaData?.getString(META_PRIVACY_POLICY_URL)
    } catch (e: PackageManager.NameNotFoundException) {
      null
    }

  companion object {
    private const val TAG = "HealthSpec"
    const val META_PRIVACY_POLICY_URL = "dev.healthspec.PRIVACY_POLICY_URL"
  }
}
