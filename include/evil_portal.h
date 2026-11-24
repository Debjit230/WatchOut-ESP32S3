#pragma once
#include <Arduino.h>

// Evil Portal — educational/lab use only
// Deploy ONLY on hardware you own. Using this against third parties is illegal.

void     evilPortalInit();
bool     evilPortalStart(const String& ssid, const String& password = "");
void     evilPortalStop();
bool     evilPortalIsRunning();
void     evilPortalPoll();               // call every loop

// Captured credentials (username:password pairs)
int      evilPortalCaptureCount();
String   evilPortalGetCapture(int idx);
void     evilPortalClearCaptures();

// Stats
uint32_t evilPortalGetRequestCount();
uint32_t evilPortalGetConnectCount();
String   evilPortalGetIP();
int      evilPortalGetClientCount();