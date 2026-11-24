#include "sniffer.h"
#include <WiFi.h>
#include <esp_wifi.h>

static volatile uint32_t sTotal = 0, sMgmt = 0, sCtrl = 0, sData = 0;
static volatile uint32_t sProbe = 0, sBeacon = 0, sEAPOL = 0;
static volatile bool sRunning = false;
static uint8_t sChan = 1;
static unsigned long sLastHop = 0, sLastRate = 0, sLastTotal = 0;
static float sRateFps = 0.0f;
static portMUX_TYPE sMux = portMUX_INITIALIZER_UNLOCKED;

static void snifferCb(void* buf, wifi_promiscuous_pkt_type_t type) {
  const wifi_promiscuous_pkt_t* pkt = (const wifi_promiscuous_pkt_t*)buf;
  if (!pkt || pkt->rx_ctrl.sig_len < 24) return;

  portENTER_CRITICAL(&sMux);
  sTotal++;

  if (type == WIFI_PKT_MGMT) {
    sMgmt++;
    const uint8_t* p = pkt->payload;
    uint8_t subtype = p[0] & 0xF0;
    if (subtype == 0x40) sProbe++;       // probe request
    if (subtype == 0x80) sBeacon++;      // beacon
  } else if (type == WIFI_PKT_CTRL) {
    sCtrl++;
  } else if (type == WIFI_PKT_DATA) {
    sData++;
    // EAPOL detection (EtherType 0x888E)
    if (pkt->rx_ctrl.sig_len > 32) {
      const uint8_t* p = pkt->payload;
      if (p[32] == 0x88 && p[33] == 0x8E) sEAPOL++;
    }
  }
  portEXIT_CRITICAL(&sMux);
}

bool snifferStart() {
  if (sRunning) return true;
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false, false);

  portENTER_CRITICAL(&sMux);
  sTotal = sMgmt = sCtrl = sData = sProbe = sBeacon = sEAPOL = 0;
  portEXIT_CRITICAL(&sMux);

  esp_wifi_set_promiscuous_rx_cb(&snifferCb);
  wifi_promiscuous_filter_t f = {};
  f.filter_mask = WIFI_PROMIS_FILTER_MASK_ALL;
  esp_wifi_set_promiscuous_filter(&f);
  esp_wifi_set_promiscuous(true);
  esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);
  sChan = 1;
  sLastHop = millis();
  sRunning = true;
  return true;
}

void snifferStop() {
  if (!sRunning) return;
  esp_wifi_set_promiscuous(false);
  sRunning = false;
}

bool snifferIsRunning() { return sRunning; }

void snifferPoll() {
  if (!sRunning) return;
  unsigned long now = millis();

  // Hop channels every 400 ms
  if (now - sLastHop >= 400) {
    sLastHop = now;
    sChan = (sChan % 13) + 1;
    esp_wifi_set_channel(sChan, WIFI_SECOND_CHAN_NONE);
  }

  // Recompute FPS once per second
  if (now - sLastRate >= 1000) {
    uint32_t cur = sTotal;
    sRateFps = (float)(cur - sLastTotal);
    sLastTotal = cur;
    sLastRate = now;
  }
}

uint32_t snifferTotalFrames()  { return sTotal; }
uint32_t snifferMgmtFrames()   { return sMgmt; }
uint32_t snifferCtrlFrames()   { return sCtrl; }
uint32_t snifferDataFrames()   { return sData; }
uint32_t snifferProbeRequests(){ return sProbe; }
uint32_t snifferBeacons()      { return sBeacon; }
uint32_t snifferEAPOL()        { return sEAPOL; }
float    snifferRateFps()      { return sRateFps; }
uint8_t  snifferCurrentChannel(){ return sChan; }