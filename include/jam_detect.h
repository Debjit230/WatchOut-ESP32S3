#pragma once
#include <Arduino.h>

// Jam Detector — counts deauth/disassoc frames. Passive detection, safe to run.

bool     jamDetectStart();
void     jamDetectStop();
bool     jamDetectIsRunning();
void     jamDetectPoll();

// Detections
uint32_t jamDetectDeauthCount();
uint32_t jamDetectDisassocCount();
uint32_t jamDetectAuthFloodCount();
bool     jamDetectIsJamming();
int      jamDetectThreatLevel();       // 0-100
String   jamDetectLastAttackerMAC();
uint8_t  jamDetectCurrentChannel();