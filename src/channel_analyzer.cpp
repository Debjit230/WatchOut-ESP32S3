#include "channel_analyzer.h"
#include <WiFi.h>
#include <esp_wifi.h>

#define CH_COUNT 13

static volatile uint16_t sBeacons[CH_COUNT] = {};
static volatile uint16_t sProbes[CH_COUNT] = {};
static volatile uint16_t sActiveAPs[CH_COUNT] = {};
static float sUtil[CH_COUNT] = {};
static bool sRunning = false;
static uint8_t sCurCh = 1;
static unsigned long sLastHop = 0, sLastCalc = 0;
static portMUX_TYPE sMux = portMUX_INITIALIZER_UNLOCKED;

// Simple MAC tracking — remember unique APs per channel
static uint8_t sSeen[CH_COUNT][30][6];
static uint8_t sSeenCount[CH_COUNT] = {};

static bool isNewAP(uint8_t ch, const uint8_t* mac) {
  int chIdx = ch - 1;
  if (chIdx < 0 || chIdx >= CH_COUNT) return false;
  if (sSeenCount[chIdx] >= 30) return false;
  for (int i = 0; i < sSeenCount[chIdx]; i++) {
    if (memcmp(sSeen[chIdx][i], mac, 6) == 0) return false;
  }
  memcpy(sSeen[chIdx][sSeenCount[chIdx]], mac, 6);
  sSeenCount[chIdx]++;
  return true;
}

static void chCb(void* buf, wifi_promiscuous_pkt_type_t type) {
  if (type != WIFI_PKT_MGMT) return;
  const wifi_promiscuous_pkt_t* pkt = (const wifi_promiscuous_pkt_t*)buf;
  if (!pkt || pkt->rx_ctrl.sig_len < 24) return;
  const uint8_t* p = pkt->payload;
  uint8_t subtype = p[0] & 0xF0;
  uint8_t ch = pkt->rx_ctrl.channel;
  if (ch < 1 || ch > 13) return;

  portENTER_CRITICAL(&sMux);
  if (subtype == 0x80) {
    sBeacons[ch - 1]++;
    if (isNewAP(ch, &p[10])) sActiveAPs[ch - 1]++;
  } else if (subtype == 0x40) {
    sProbes[ch - 1]++;
  }
  portEXIT_CRITICAL(&sMux);
}

bool channelAnalyzerStart() {
  if (sRunning) return true;
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false, false);

  portENTER_CRITICAL(&sMux);
  for (int i = 0; i < CH_COUNT; i++) {
    sBeacons[i] = sProbes[i] = sActiveAPs[i] = sSeenCount[i] = 0;
    sUtil[i] = 0.0f;
  }
  portEXIT_CRITICAL(&sMux);

  esp_wifi_set_promiscuous_rx_cb(&chCb);
  wifi_promiscuous_filter_t f = {};
  f.filter_mask = WIFI_PROMIS_FILTER_MASK_MGMT;
  esp_wifi_set_promiscuous_filter(&f);
  esp_wifi_set_promiscuous(true);
  esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);
  sCurCh = 1;
  sLastHop = millis();
  sLastCalc = millis();
  sRunning = true;
  return true;
}

void channelAnalyzerStop() {
  if (!sRunning) return;
  esp_wifi_set_promiscuous(false);
  sRunning = false;
}

bool channelAnalyzerIsRunning() { return sRunning; }

void channelAnalyzerPoll() {
  if (!sRunning) return;
  unsigned long now = millis();

  if (now - sLastHop >= 250) {
    sLastHop = now;
    sCurCh = (sCurCh % 13) + 1;
    esp_wifi_set_channel(sCurCh, WIFI_SECOND_CHAN_NONE);
  }

  // Recompute utilization every 2 seconds (ratio of activity to max observed)
  if (now - sLastCalc >= 2000) {
    sLastCalc = now;
    portENTER_CRITICAL(&sMux);
    uint16_t maxAct = 1;
    for (int i = 0; i < CH_COUNT; i++) {
      uint16_t a = sBeacons[i] + sProbes[i];
      if (a > maxAct) maxAct = a;
    }
    for (int i = 0; i < CH_COUNT; i++) {
      float u = (float)(sBeacons[i] + sProbes[i]) / (float)maxAct;
      sUtil[i] = sUtil[i] * 0.6f + u * 0.4f;
    }
    portEXIT_CRITICAL(&sMux);
  }
}

int channelAPCount(int ch) {
  if (ch < 1 || ch > 13) return 0;
  return sActiveAPs[ch - 1];
}
int channelClientCount(int ch) {
  if (ch < 1 || ch > 13) return 0;
  return sProbes[ch - 1];
}
float channelUtilization(int ch) {
  if (ch < 1 || ch > 13) return 0.0f;
  return sUtil[ch - 1];
}
int channelBestChannel() {
  int best = 1;
  float lowest = 999.0f;
  for (int i = 0; i < CH_COUNT; i++) {
    if (sUtil[i] < lowest) { lowest = sUtil[i]; best = i + 1; }
  }
  return best;
}
int channelTotalAPs() {
  int n = 0;
  for (int i = 0; i < CH_COUNT; i++) n += sActiveAPs[i];
  return n;
}
int channelTotalClients() {
  int n = 0;
  for (int i = 0; i < CH_COUNT; i++) n += sProbes[i];
  return n;
}