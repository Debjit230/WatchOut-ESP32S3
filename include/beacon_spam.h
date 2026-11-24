#pragma once
#include <Arduino.h>

// Beacon Spam — floods nearby devices with fake Wi-Fi networks.
// LAB USE ONLY — deploying this in public is illegal.

void     beaconSpamInit();
bool     beaconSpamStart(int count = 50);  // count = number of SSIDs (default 50)
void     beaconSpamStop();
bool     beaconSpamIsRunning();
void     beaconSpamPoll();

// Stats
uint32_t beaconSpamFrameCount();
uint32_t beaconSpamSsidCount();
uint8_t  beaconSpamChannel();
float    beaconSpamRateFps();              // frames per second
String   beaconSpamCurrentSsid();          // what's being broadcast right now

// Configuration
void     beaconSpamSetChannel(uint8_t ch); // 1..13
void     beaconSpamSetMode(int mode);      // 0 = random, 1 = clone (real SSIDs)
int      beaconSpamGetMode();