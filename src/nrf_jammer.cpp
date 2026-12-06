#include "nrf_jammer.h"
#include <LoRa.h>

// ---- externs from main.cpp ----
extern RF24    nrf24;
extern bool    nrf24Ready;
extern int     jamChannel;
extern bool    loraOK;
extern bool    loraAsleep;
extern void    ledFlash(uint8_t r, uint8_t g, uint8_t b, uint16_t ms);

// ---- public state ----
const char* NRF_JAM_MODE_NAMES[5] = { "All ch", "1-27", "28-55", "56-83", "Single" };

bool     nrfJamRunning = false;
uint8_t  nrfJamMode    = JAM_ALL;
uint32_t nrfJamFrames  = 0;

// ---- internal ----
static uint8_t       nrfJamHopIdx = 0;
static unsigned long nrfJamLastTx = 0;
static const uint8_t jamPayload[32] = {
  0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA,
  0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA,
  0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA,
  0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA,
};

uint8_t jamRangeStart() {
  switch (nrfJamMode) {
    case JAM_1_27:  return 0;
    case JAM_28_55: return 27;
    case JAM_56_83: return 55;
    default:        return 0;
  }
}
uint8_t jamRangeEnd() {
  switch (nrfJamMode) {
    case JAM_1_27:  return 26;
    case JAM_28_55: return 54;
    case JAM_56_83: return 82;
    default:        return 83;
  }
}

void nrfJamStart() {
  if (!nrf24Ready) {
    Serial.println("[JAM] start failed: radio not ready");
    return;
  }
  if (nrfJamMode >= JAM_MODE_COUNT) nrfJamMode = JAM_ALL;

  // Free shared SPI bus from LoRa
  if (loraOK && !loraAsleep) {
    LoRa.sleep();
    pinMode(10, OUTPUT); digitalWrite(10, HIGH);   // LORA_CS
    loraAsleep = true;
    Serial.println("[JAM] LoRa put to sleep");
  }

  // Make sure CS lines idle high
  pinMode(14, OUTPUT); digitalWrite(14, HIGH);     // LCD_CS
  pinMode(47, OUTPUT); digitalWrite(47, HIGH);     // NRF24_CSN

  // Bruce-style radio config
  nrf24.stopListening();
  nrf24.setAutoAck(false);
  nrf24.setCRCLength(RF24_CRC_DISABLED);
  nrf24.setDataRate(RF24_2MBPS);
  nrf24.setPALevel(RF24_PA_MAX);
  nrf24.setPayloadSize(32);
  nrf24.openWritingPipe(0xE7E7E7E7E7ULL);

  if (nrfJamMode == JAM_SINGLE) {
    // Single channel — constant carrier = strongest jam
    nrf24.setChannel(jamChannel);
    nrf24.startConstCarrier(RF24_PA_MAX, jamChannel);
    Serial.printf("[JAM] const-carrier ch=%d\n", jamChannel);
  } else {
    // Range modes — packet hop
    nrfJamHopIdx = jamRangeStart();
    nrf24.setChannel(nrfJamHopIdx);
    Serial.printf("[JAM] hop range %d-%d\n",
                  jamRangeStart(), jamRangeEnd());
  }

  nrfJamRunning = true;
  nrfJamFrames  = 0;
  nrfJamLastTx  = 0;
  ledFlash(255, 0, 0, 200);
  Serial.printf("[JAM] started mode=%s\n", NRF_JAM_MODE_NAMES[nrfJamMode]);
}

void nrfJamStop() {
  if (!nrfJamRunning) return;

  if (nrf24Ready) {
    if (nrfJamMode == JAM_SINGLE) nrf24.stopConstCarrier();
    // Restore safe idle state
    nrf24.setChannel(76);
    nrf24.setAutoAck(true);
    nrf24.setCRCLength(RF24_CRC_16);
    nrf24.setPALevel(RF24_PA_MIN);
    nrf24.stopListening();
  }

  nrfJamRunning = false;
  ledFlash(0, 0, 0, 100);
  Serial.println("[JAM] stopped");
}

void nrfJamPoll() {
  if (!nrfJamRunning || !nrf24Ready) return;

  // Single mode = const carrier, no TX needed
  if (nrfJamMode == JAM_SINGLE) return;

  unsigned long now = millis();
  if (now - nrfJamLastTx < NRF_JAM_HOP_MS) return;
  nrfJamLastTx = now;

  uint8_t s = jamRangeStart();
  uint8_t e = jamRangeEnd();
  if (nrfJamHopIdx < s || nrfJamHopIdx > e) nrfJamHopIdx = s;

  nrf24.setChannel(nrfJamHopIdx);
  nrf24.writeFast(jamPayload, 32);
  nrfJamFrames++;

  nrfJamHopIdx++;
  if (nrfJamHopIdx > e) nrfJamHopIdx = s;

  yield();
}