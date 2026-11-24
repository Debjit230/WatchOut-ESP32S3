#include "beacon_spam.h"
#include <WiFi.h>
#include <esp_wifi.h>

// ------------------------------------------------------------------
// Tuning
// ------------------------------------------------------------------
#define BS_MAX_SSIDS       100     // hard limit on how many SSIDs you can spam
#define BS_BURST_PER_LOOP  4       // frames sent per loop pass (tune for CPU load)
#define BS_BURST_INTERVAL  20      // ms between bursts
#define BS_SSID_MAX_LEN    32

// ------------------------------------------------------------------
// The four "modes" of beacon spam, expressed as lookup strings.
// Every string is a well-formed SSID that nearby phones will display.
// ------------------------------------------------------------------
static const char* RANDOM_POOL[] = {
  "Free WiFi",       "Public WiFi",    "Guest Network", "Coffee Shop",
  "Airport WiFi",    "Hotel Guest",    "Starbucks",     "McDonalds Free",
  "Home Network",    "MyWiFi",         "AndroidAP",     "iPhone Hotspot",
  "TP-Link_2.4G",    "NETGEAR",        "Linksys",       "D-Link",
  "Xfinity WiFi",    "CenturyLink",    "Spectrum WiFi", "AT&T WiFi",
  "Verizon_4G",      "T-Mobile Hotspot","Google Starbucks","Free Public",
  "Connect Here",    "Login Required", "Captive Portal","Welcome",
  "Office WiFi",     "Guest Access",   "Conference Room","Printer",
  "DIRECT-AB-PC",    "HP-Print-25",    "Canon-TS3100",  "Epson-4F2A",
  "SmartTV",         "Roku-Stream",    "Amazon-Ring",   "Nest-Thermostat",
  "Tesla_Model3",    "IoT-Device",     "Living Room",   "Bedroom",
  "Floor 1",         "Floor 2",        "Warehouse",     "Lobby",
  "Test1",           "Test2",          "Admin",         "Router Setup",
  "FBI Surveillance","Virus Alert",    "Hack Me",       "Free Movies",
  "Cafe Free",       "Bakery WiFi",    "Restaurant",    "Bar WiFi",
  "Mall WiFi",       "Park WiFi",      "Library",       "School Guest",
  "University",      "Campus",         "Dorm Net",      "Lab WiFi",
  "Print Server",    "NAS Drive",      "Backup",        "IoT",
  "5G Ultra",        "6G Future",      "Satellite",     "Cable WiFi",
  "Fiber Net",       "Gigabit",        "Fast WiFi",     "Slow WiFi"
};
static const int RANDOM_POOL_SIZE = sizeof(RANDOM_POOL) / sizeof(RANDOM_POOL[0]);

// ------------------------------------------------------------------
// Beacon frame template (variable-length; SSID appended per send)
// ------------------------------------------------------------------
typedef struct {
  uint8_t  frame_control[2] = {0x80, 0x00};       // beacon
  uint8_t  duration[2]      = {0x00, 0x00};
  uint8_t  dest[6]          = {0xFF,0xFF,0xFF,0xFF,0xFF,0xFF};
  uint8_t  source[6]        = {};                  // filled per SSID
  uint8_t  bssid[6]         = {};                  // same as source
  uint8_t  sequence[2]      = {0x00, 0x00};
  uint8_t  timestamp[8]     = {0,0,0,0,0,0,0,0};   // 8-byte timestamp
  uint8_t  interval[2]      = {0x64, 0x00};        // 100 TU
  uint8_t  capability[2]    = {0x31, 0x04};        // ESS + privacy + short preamble
  uint8_t  ssid_ie[2];                             // IE id + length, filled per send
  uint8_t  ssid_data[BS_SSID_MAX_LEN];             // SSID bytes
  uint8_t  rates[12]        = {
    0x01, 0x08, 0x82, 0x84, 0x8B, 0x96, 0x0C, 0x12, 0x18, 0x24,
    0x00, 0x00                                      // pad; last IE overwritten below
  };
  uint8_t  ds_param[3]      = {0x03, 0x01, 1};      // DS parameter (channel)
} beacon_frame_t;

static beacon_frame_t sFrame;
static uint8_t        sCurChannel = 1;
static bool           sRunning = false;
static int            sMode = 0;                     // 0 = random, 1 = clone
static int            sCount = 50;                   // how many SSIDs to cycle
static uint32_t       sFrames = 0;
static uint32_t       sBursts = 0;
static unsigned long  sLastBurst = 0;
static unsigned long  sLastRate = 0;
static uint32_t       sLastFrames = 0;
static float          sRateFps = 0.0f;
static int            sCurrentIdx = 0;

// Pre-computed per-SSID data
static String   sSsidList[BS_MAX_SSIDS];
static uint8_t  sSsidMacs[BS_MAX_SSIDS][6];
static uint8_t  sSsidLens[BS_MAX_SSIDS];

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
static uint32_t sRng = 0xDEADBEEF;

static uint32_t xorshift32() {
  sRng ^= sRng << 13;
  sRng ^= sRng >> 17;
  sRng ^= sRng << 5;
  return sRng;
}

static void randomMac(uint8_t* mac) {
  // Locally-administered unicast MAC: byte 0 bit 1 set, bit 0 clear
  mac[0] = 0x02 | (xorshift32() & 0xFC);   // 0x02..0xFE, even
  mac[1] = xorshift32() & 0xFF;
  mac[2] = xorshift32() & 0xFF;
  mac[3] = xorshift32() & 0xFF;
  mac[4] = xorshift32() & 0xFF;
  mac[5] = xorshift32() & 0xFF;
}

static bool buildSsidList(int count) {
  if (count < 1) return false;
  if (count > BS_MAX_SSIDS) count = BS_MAX_SSIDS;
  sCount = count;

  for (int i = 0; i < count; i++) {
    String ssid;
    if (sMode == 1) {
      // Clone mode: add suffix to real SSIDs from a scan
      // (implemented by caller via beaconSpamSetMode(1) before Start)
      ssid = String(RANDOM_POOL[i % RANDOM_POOL_SIZE]);
    } else {
      ssid = String(RANDOM_POOL[i % RANDOM_POOL_SIZE]);
    }

    // Ensure unique: append index if duplicate
    bool dup = true;
    while (dup) {
      dup = false;
      for (int j = 0; j < i; j++) {
        if (sSsidList[j] == ssid) { dup = true; break; }
      }
      if (dup) {
        ssid = String(RANDOM_POOL[i % RANDOM_POOL_SIZE]) + "_" + String(xorshift32() & 0xF);
      }
    }
    sSsidList[i] = ssid;
    sSsidLens[i] = (uint8_t)ssid.length();
    if (sSsidLens[i] > BS_SSID_MAX_LEN) sSsidLens[i] = BS_SSID_MAX_LEN;
    randomMac(sSsidMacs[i]);
  }
  return true;
}

// ------------------------------------------------------------------
// Send one beacon frame for SSID index `idx`
// ------------------------------------------------------------------
static void sendBeacon(int idx) {
  if (idx < 0 || idx >= sCount) return;

  // Update frame for this SSID
  memcpy(sFrame.source, sSsidMacs[idx], 6);
  memcpy(sFrame.bssid,  sSsidMacs[idx], 6);
  sFrame.ssid_ie[0] = 0x00;                          // SSID element ID
  sFrame.ssid_ie[1] = sSsidLens[idx];
  memcpy(sFrame.ssid_data, sSsidList[idx].c_str(), sSsidLens[idx]);
  sFrame.ds_param[2] = sCurChannel;

  // Increment timestamp (microseconds since boot roughly)
  uint64_t ts = (uint64_t)micros();
  memcpy(sFrame.timestamp, &ts, 8);

  // Length = fixed fields + ssid_ie (2) + ssid_data (len) + rates (10) + ds_param (3)
  int total_len = 24                         // MAC header
                + 8                          // timestamp
                + 2                          // interval
                + 2                          // capability
                + 2 + sSsidLens[idx]         // SSID IE
                + 10                         // supported rates IE (1+1+8)
                + 3;                         // DS parameter IE

  esp_wifi_80211_tx(WIFI_IF_STA, &sFrame, total_len, false);
  sFrames++;
}

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------
void beaconSpamInit() {
  // nothing to init
}

bool beaconSpamStart(int count) {
  if (sRunning) return true;

  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false, false);

  if (!buildSsidList(count)) return false;

  // Channel 6 is a common compromise (most 2.4 GHz APs use 1, 6, or 11)
  sCurChannel = 6;
  esp_wifi_set_channel(sCurChannel, WIFI_SECOND_CHAN_NONE);

  sRunning    = true;
  sFrames     = 0;
  sBursts     = 0;
  sLastBurst  = millis();
  sLastRate   = millis();
  sLastFrames = 0;
  sRateFps    = 0.0f;
  sCurrentIdx = 0;
  sRng        = (uint32_t)micros() | 1;

  return true;
}

void beaconSpamStop() {
  sRunning = false;
}

bool beaconSpamIsRunning() { return sRunning; }

void beaconSpamPoll() {
  if (!sRunning) return;
  unsigned long now = millis();

  // Send a burst of frames
  if (now - sLastBurst >= BS_BURST_INTERVAL) {
    sLastBurst = now;
    for (int k = 0; k < BS_BURST_PER_LOOP; k++) {
      sendBeacon(sCurrentIdx);
      sCurrentIdx = (sCurrentIdx + 1) % sCount;
    }
    sBursts++;
  }

  // Recompute rate every second
  if (now - sLastRate >= 1000) {
    uint32_t cur = sFrames;
    sRateFps = (float)(cur - sLastFrames);
    sLastFrames = cur;
    sLastRate = now;
  }
}

// ------------------------------------------------------------------
// Getters
// ------------------------------------------------------------------
uint32_t beaconSpamFrameCount() { return sFrames; }
uint32_t beaconSpamSsidCount()  { return sCount; }
uint8_t  beaconSpamChannel()    { return sCurChannel; }
float    beaconSpamRateFps()    { return sRateFps; }

String beaconSpamCurrentSsid() {
  if (sCurrentIdx < 0 || sCurrentIdx >= sCount) return "";
  return sSsidList[sCurrentIdx];
}

void beaconSpamSetChannel(uint8_t ch) {
  if (ch < 1 || ch > 13) return;
  sCurChannel = ch;
  if (sRunning) esp_wifi_set_channel(ch, WIFI_SECOND_CHAN_NONE);
}

void beaconSpamSetMode(int mode) {
  sMode = (mode == 1) ? 1 : 0;
}

int beaconSpamGetMode() { return sMode; }