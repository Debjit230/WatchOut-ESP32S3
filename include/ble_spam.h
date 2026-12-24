#ifndef BLE_SPAM_H
#define BLE_SPAM_H

#include <Arduino.h>
#include <NimBLEDevice.h>

// ===== BLE Spam mode enum =====
enum BLESpamMode : uint8_t {
  BLE_SPAM_OFF = 0,
  BLE_SPAM_APPLE_PAIR,      // Apple Proximity Pairing (AirPods-style popup)
  BLE_SPAM_APPLE_ACTION,    // Apple Nearby Action
  BLE_SPAM_ANDROID_ALERT,   // Google Fast Pair
  BLE_SPAM_WINDOWS_SWIFT,   // Microsoft Swift Pair
  BLE_SPAM_BEACON,          // Generic iBeacon/Eddystone
  BLE_SPAM_RANDOM_ALL       // Cycle through all of the above
};

// ===== Public API =====
void bleSpamBegin();                          // Init (call after NimBLE init)
void bleSpamStart(BLESpamMode mode);          // Start a specific mode
void bleSpamStop();                           // Stop
void bleSpamPoll();                           // Call from main loop; rotates payload/MAC
bool bleSpamIsRunning();
BLESpamMode bleSpamCurrentMode();
const char* bleSpamModeName(BLESpamMode mode);
uint32_t bleSpamPacketCount();

// ===== Menu items for UI =====
extern const char* BLE_SPAM_MENU_ITEMS[];
extern const int BLE_SPAM_MENU_COUNT;

#endif