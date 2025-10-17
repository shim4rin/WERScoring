# Fix: Whitelist Plugin Build Error

## Error Description
```
error: cannot find symbol
import org.apache.cordova.Whitelist;
```

## Root Cause
The `cordova-plugin-whitelist` plugin is **deprecated** and incompatible with Cordova Android 10+. The Whitelist functionality has been moved into Cordova core, and the plugin now causes compilation errors.

## Solution

Follow these steps to fix the build error:

### Step 1: Remove the Whitelist Plugin

```bash
cd C:\Coderists\WERScoring
cordova plugin remove cordova-plugin-whitelist
```

### Step 2: Clean the Build

```bash
cordova clean
```

### Step 3: Remove and Re-add Android Platform

```bash
cordova platform remove android
cordova platform add android
```

### Step 4: Rebuild

```bash
cordova build android
```

## Complete Command Sequence

Copy and paste these commands one at a time:

```bash
# Navigate to your project
cd C:\Coderists\WERScoring

# Remove the problematic plugin
cordova plugin remove cordova-plugin-whitelist

# Clean build files
cordova clean

# Remove and re-add Android platform
cordova platform remove android
cordova platform add android

# Rebuild the project
cordova build android
```

## Verification

After running these commands, verify your plugins:

```bash
cordova plugin list
```

You should see something like:
```
cordova-plugin-device 2.1.0 "Device"
cordova-plugin-file 8.0.0 "File"
cordova-filechooser 1.0.0 "FileChooser"
cordova-plugin-x-socialsharing 6.0.4 "SocialSharing"
```

**Important:** `cordova-plugin-whitelist` should NOT be in this list!

## Why This Happens

Starting with Cordova Android 10.0.0, the Whitelist functionality was integrated directly into the Cordova framework. The separate plugin is no longer needed and actually conflicts with the built-in implementation.

### What Whitelist Does

The whitelist feature controls:
- Which external URLs your app can navigate to
- Which external URLs your app can make AJAX requests to
- Which URLs can open in the system browser

### How to Configure Whitelist (Without the Plugin)

In your `config.xml`, you can still use these tags:

```xml
<!-- Allow all navigation -->
<allow-navigation href="*" />

<!-- Allow specific domains -->
<allow-navigation href="https://example.com/*" />

<!-- Allow intent (opening external apps) -->
<allow-intent href="http://*/*" />
<allow-intent href="https://*/*" />
<allow-intent href="tel:*" />
<allow-intent href="sms:*" />
<allow-intent href="mailto:*" />

<!-- Allow access to external resources -->
<access origin="*" />
```

These work natively in Cordova without any plugin!

## If You Still Have Issues

### Issue: Build still fails after removing plugin

**Solution:**
```bash
# Nuclear option - completely rebuild
cd C:\Coderists\WERScoring

# Remove all platforms
cordova platform remove android
cordova platform remove ios

# Remove platforms directory manually if it exists
rmdir /s /q platforms

# Re-add Android
cordova platform add android

# Build again
cordova build android
```

### Issue: Plugin won't remove

**Solution:**
```bash
# Force remove
cordova plugin remove cordova-plugin-whitelist --force

# Or manually delete from config.xml and run
cordova prepare
```

### Issue: "Plugin not found" error

**Solution:**
This means it's already removed, which is good! Continue with the rebuild:
```bash
cordova platform remove android
cordova platform add android
cordova build android
```

## Understanding Cordova Security

### Content Security Policy (CSP)

In your `index.html`, you might see a `<meta>` tag like this:

```html
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self' data: gap: https://ssl.gstatic.com 'unsafe-eval'; 
               style-src 'self' 'unsafe-inline'; 
               media-src *; 
               img-src 'self' data: content:;">
```

This is your **Content Security Policy** and it's separate from the Whitelist plugin. Keep this in your HTML - it helps protect your app from XSS attacks.

### Access Control in config.xml

Your `config.xml` already has these (no plugin needed):

```xml
<access origin="*" />
<allow-intent href="http://*/*" />
<allow-intent href="https://*/*" />
<allow-intent href="tel:*" />
<allow-intent href="sms:*" />
<allow-intent href="mailto:*" />
<allow-intent href="geo:*" />
```

These work automatically in Cordova 10+!

## Summary

✅ **Remove** `cordova-plugin-whitelist` plugin
✅ **Keep** the `<access>` and `<allow-intent>` tags in config.xml
✅ **Keep** the Content Security Policy `<meta>` tag in index.html
✅ **Rebuild** your project after removing the plugin

The whitelist functionality still works, it's just built-in now instead of being a separate plugin!

## Quick Fix Commands (Copy-Paste)

```bash
cd C:\Coderists\WERScoring && cordova plugin remove cordova-plugin-whitelist && cordova clean && cordova platform remove android && cordova platform add android && cordova build android
```

**Or step by step:**

```bash
cd C:\Coderists\WERScoring
cordova plugin remove cordova-plugin-whitelist
cordova clean
cordova platform remove android
cordova platform add android
cordova build android
```

Your app should now build successfully! 🎉

## Reference Links

- [Cordova Android 10.0.0 Release Notes](https://cordova.apache.org/announcements/2020/06/29/cordova-android-9.0.0.html)
- [Cordova Whitelist Guide](https://cordova.apache.org/docs/en/latest/guide/appdev/whitelist/)
- [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)

