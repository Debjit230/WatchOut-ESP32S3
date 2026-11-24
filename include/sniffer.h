#pragma once
#include <Arduino.h>

// Passive sniffer — counts frames by type. LAB USE ONLY.

bool     snifferStart();
void     snifferStop();
bool     snifferIsRunning();
void     snifferPoll();

// Statistics
uint32_t snifferTotalFrames();
uint32_t snifferMgmtFrames();
uint32_t snifferCtrlFrames();
uint32_t snifferDataFrames();
uint32_t snifferProbeRequests();
uint32_t snifferBeacons();
uint32_t snifferEAPOL();
float    snifferRateFps();        // frames per second (smoothed)
uint8_t  snifferCurrentChannel();