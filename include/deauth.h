#pragma once
#include <Arduino.h>

// ---- Lifecycle ----
void deauthInit();
void deauthSetUiCallback(void (*cb)(void));

// ---- Scan (discover targets) ----
bool deauthStartScan();
void deauthStopScan();
void deauthClearTargets();
bool deauthIsScanning();

// ---- Attack (transmit deauth frames) ----
void deauthStartAttack(uint8_t reasonIdx = 4);
void deauthStopAttack();
bool deauthIsAttacking();
uint32_t deauthSentCount();

// ---- Poll (call every loop) ----
void deauthPoll();

// ---- Target list access ----
int  deauthTargetCount();
int  deauthSelectedIndex();
void deauthSelect(int idx);
String deauthTargetBssidStr(int idx);
String deauthTargetClientStr(int idx);
int    deauthTargetRssi(int idx);
int    deauthTargetChannel(int idx);

// ---- Options ----
bool deauthIsBroadcast();
void deauthSetBroadcast(bool on);
int  deauthReasonIndex();
void deauthNextReason();
const char* deauthReasonName(int idx);

// ---- UI helpers ----
uint16_t deauthRssiColor(int rssi);