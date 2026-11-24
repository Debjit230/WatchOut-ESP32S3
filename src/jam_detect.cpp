#include "jam_detect.h"
#include <WiFi.h>
#include <esp_wifi.h>

static volatile uint32_t sDeauth = 0, sDisassoc = 0, sAuthFlood = 0;
static volatile unsigned long sLastDeauthMs = 0;
static uint8_t sAttackerMAC[6] = {};
static bool sAttackerKnown = false;
static bool sRunning = false;
static uint8_t sChan = 1;
static unsigned long sLastHop = 0, sLastDecay = 0;
static float sThreat = 0.0f;
static portMUX_TYPE sMux = portMUX_INITIALIZER_UNLOCKED;

static void jamCb(void* buf, wifi_promiscuous_pkt_type_t type) {
  if (type != WIFI_PKT_MGMT) return;
  const wifi_promiscuous_pkt_t* pkt = (const wifi_promiscuous_pkt_t*)buf;
  if (!pkt || pkt->rx_ctrl.sig_len < 24) return;
  const uint8_t* p = pkt->payload;
  uint8_t subtype = p[0] & 0xF0;

  portENTER_CRITICAL(&sMux);
  if (subtype == 0xC0) {                 // deauth
    sDeauth++;
    sLastDeauthMs = millis();
    memcpy(sAttackerMAC, &p[10], 6);     // addr2 = source
    sAttackerKnown = true;
  } else if (subtype == 0xA0) {          // disassoc
    sDisassoc++;
    sLastDeauthMs = millis();
    memcpy(sAttackerMAC, &p[10], 6);
    sAttackerKnown = true;
  } else if (subtype == 0xB0) {          // auth
    sAuthFlood++;
  }
  portEXIT_CRITICAL(&sMux);
}

bool jamDetectStart() {
  if (sRunning) return true;
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false, false);

  portENTER_CRITICAL(&sMux);
  sDeauth = sDisassoc = sAuthFlood = 0;
  sThreat = 0.0f;
  sAttackerKnown = false;
  portEXIT_CRITICAL(&sMux);

  esp_wifi_set_promiscuous_rx_cb(&jamCb);
  wifi_promiscuous_filter_t f = {};
  f.filter_mask = WIFI_PROMIS_FILTER_MASK_MGMT;
  esp_wifi_set_promiscuous_filter(&f);
  esp_wifi_set_promiscuous(true);
  esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);
  sChan = 1;
  sLastHop = millis();
  sLastDecay = millis();
  sRunning = true;
  return true;
}

void jamDetectStop() {
  if (!sRunning) return;
  esp_wifi_set_promiscuous(false);
  sRunning = false;
}

bool jamDetectIsRunning() { return sRunning; }

void jamDetectPoll() {
  if (!sRunning) return;
  unsigned long now = millis();

  if (now - sLastHop >= 200) {
    sLastHop = now;
    sChan = (sChan % 13) + 1;
    esp_wifi_set_channel(sChan, WIFI_SECOND_CHAN_NONE);
  }

  // Decay threat score by 5% per second
  if (now - sLastDecay >= 1000) {
    sLastDecay = now;
    portENTER_CRITICAL(&sMux);
    // Recent deauths spike threat; continuous jamming keeps it high
    float target = 0.0f;
    if (now - sLastDeauthMs < 3000) {
      uint32_t recent = sDeauth + sDisassoc;
      target = (recent > 100) ? 100.0f : (recent > 20 ? 80.0f : 40.0f);
    }
    sThreat = sThreat * 0.85f + target * 0.15f;
    portEXIT_CRITICAL(&sMux);
  }
}

uint32_t jamDetectDeauthCount()    { return sDeauth; }
uint32_t jamDetectDisassocCount()  { return sDisassoc; }
uint32_t jamDetectAuthFloodCount() { return sAuthFlood; }
bool     jamDetectIsJamming()      { return sThreat > 30.0f; }
int      jamDetectThreatLevel()    { return (int)sThreat; }
uint8_t  jamDetectCurrentChannel() { return sChan; }

String jamDetectLastAttackerMAC() {
  if (!sAttackerKnown) return "";
  char b[18];
  snprintf(b, sizeof(b), "%02X:%02X:%02X:%02X:%02X:%02X",
           sAttackerMAC[0], sAttackerMAC[1], sAttackerMAC[2],
           sAttackerMAC[3], sAttackerMAC[4], sAttackerMAC[5]);
  return String(b);
}