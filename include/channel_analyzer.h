#pragma once
#include <Arduino.h>

// Channel Analyzer — shows congestion per Wi-Fi channel.
// This is SAFE to run — it only reads public beacon/probe frames.

bool     channelAnalyzerStart();
void     channelAnalyzerStop();
bool     channelAnalyzerIsRunning();
void     channelAnalyzerPoll();

// Per-channel data (channels 1..13 = indices 0..12)
int      channelAPCount(int ch);
int      channelClientCount(int ch);
float    channelUtilization(int ch);   // 0.0..1.0 (smoothed)
int      channelBestChannel();          // least congested
int      channelTotalAPs();
int      channelTotalClients();