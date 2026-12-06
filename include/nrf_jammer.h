#ifndef NRF_JAMMER_H
#define NRF_JAMMER_H

#include <Arduino.h>
#include <RF24.h>

// Jammer modes (order MUST match NRF_JAM_MODE_NAMES[])
enum : uint8_t {
  JAM_ALL    = 0,   // channels   0..83  (2400..2483 MHz)
  JAM_1_27   = 1,   // channels   0..26
  JAM_28_55  = 2,   // channels  27..54
  JAM_56_83  = 3,   // channels  55..82
  JAM_SINGLE = 4,   // single channel = jamChannel
};
#define JAM_MODE_COUNT 5

// Shared state
extern const char* NRF_JAM_MODE_NAMES[5];
extern bool        nrfJamRunning;
extern uint8_t     nrfJamMode;
extern uint32_t    nrfJamFrames;

// Hop interval for range modes (ms)
#define NRF_JAM_HOP_MS 2

// API
void nrfJamStart();
void nrfJamStop();
void nrfJamPoll();

// Range helpers (defined in nrf_jammer.cpp)
uint8_t jamRangeStart();
uint8_t jamRangeEnd();

#endif 