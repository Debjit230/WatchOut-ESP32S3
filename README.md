# 🕶️ WatchOut

**A pocket-sized ESP32-S3 multi-tool firmware — Wi-Fi, Bluetooth, GPS, LoRa, 2.4 GHz spectrum, IR remote, QR codes and more, all behind one joystick-driven UI.**

![Platform](https://img.shields.io/badge/platform-ESP32--S3-blue)
![Framework](https://img.shields.io/badge/framework-Arduino-00979D)
![Display](https://img.shields.io/badge/display-ST7789%20240x280-lightgrey)
![Firmware](https://img.shields.io/badge/firmware-v2.6-brightgreen)
![License](https://img.shields.io/badge/license-MIT-yellow)

---

## 📖 Overview

**WatchOut** turns an ESP32-S3 and a handful of cheap radio modules into a single handheld device with a smooth, animated UI: a scrolling app menu, spring-based list scrolling, a cascading "intro" animation on every screen, a dimmable/fading backlight, and a mood-reactive RGB status LED.

Under the hood it's one Arduino sketch that drives:

- A 240×280 SPI TFT (double-buffered for tear-free, high-frame-rate UI)
- An analog joystick + click button for all navigation
- Wi-Fi, BLE, GPS, LoRa (433 MHz), NRF24L01+ (2.4 GHz), and an IR transceiver
- Small embedded web servers (live GPS map, QR text submission page)

It's built as a "multi-tester" / maker's toolkit — equal parts smartwatch, RF Swiss-army knife, and dashboard for whatever module you've wired up.

---

## ✨ Features

### 📶 Wi-Fi
- **Wi-Fi Scan** — live AP list with SSID, RSSI, channel, security type, and signal %; tap an entry for full details (BSSID, frequency, hidden-network flag).
- **Connect AP** — pick a network, enter the password on an on-screen joystick keyboard, and connect. Shows IP, gateway, BSSID, MAC, and includes a one-tap internet connectivity test. Credentials are remembered in flash (NVS) for next time.
- **Radar** — a passive 2.4 GHz Wi-Fi management-frame sniffer rendered as a sweeping radar display. It hops across channels 1–14, tracks up to 16 nearby devices, and maps moving RSSI to blip distance.

### 📡 Bluetooth (NimBLE)
- **BLE Scan** — nearby BLE advertisers with name, MAC, RSSI, and last-seen age.
- **BLE Radar** — passive live scan that plots nearby advertisers by RSSI strength; dot placement is illustrative and does not indicate direction or distance. Click to pause/resume.
- **Media Cmd** — turns the device into a **BLE HID remote** (consumer-control + keyboard profile): Play/Pause, Volume ±, Next/Prev, Mute, Stop, and a Volume-Up-mapped **camera shutter** button for remote phone photos. Includes bonding management (Unpair all).

### 🛰️ GPS
- **Position** — live fix status, lat/lon/altitude/speed, satellite count, HDOP, and raw NMEA character count. On-demand **reverse geocoding** (via BigDataCloud, falling back to OpenStreetMap Nominatim) resolves your GPS fix to a place name.
- **Live Location** — displays an OpenStreetMap tile map directly on the watch, centered on the current GPS fix with a position marker and recent trail. Requires a GPS fix and internet-connected Wi-Fi; map tiles are downloaded as the location moves.
- **Tracker** — a self-hosted live tracking web page (Leaflet + OpenStreetMap tiles) served at `watchout.local`, plus optional uploads to any [Traccar](https://www.traccar.org/)-compatible server over the OsmAnd protocol. Can optionally beacon position over LoRa for a second node to follow.

### 📻 LoRa (433 MHz, SX1278)
- **Status** — radio health, packets sent/received, RSSI, SNR, last message.
- **Chat** — a lightweight offline messenger: a bank of editable quick-send messages (add/long-press-delete), a custom-message composer with the on-screen keyboard, and an inbox of received packets with RSSI per message.

### 📊 NRF24 Spectrum Analyzer
- Continuous, non-blocking sweep of the full 2.4 GHz ISM band (channels 0–83, 2400–2483 MHz).
- Four switchable views: **Bars** (with peak-hold), **Waterfall** history, **Wi-Fi channel load** (best-channel suggestion across the 13 Wi-Fi channels), and **Device ID** — automatic classification of what's transmitting (Wi-Fi, with SSID labelling pulled from a live scan; BLE adverts; ZigBee; wideband sources; frequency hoppers; continuous carriers; narrowband devices).
- Joystick-driven frequency marker, hold-to-freeze, live sweep-rate readout.

### 🔴 IR Remote
- **Capture** — listens for and decodes incoming IR signals (protocol, address, command, bit count), with full raw mark/space timing breakdown for anything unrecognized.
- **Sender** — replays the last captured signal, either protocol-accurate or as a raw timing replay, with adjustable carrier frequency for raw sends.
- **Custom** — hand-build NEC, Samsung, Sony, RC5, RC6, or LG codes from an address/command/repeat picker.
- **Presets** — a quick demo bank of common TV functions (Power, Volume, Channel, Mute, Input, OK).

### 🕐 Clock, 📅 Date & 🌤️ Weather
- Time is synced from GPS (NMEA) or NTP and kept with a software RTC; big-digit clock and calendar screens, time zone aware.
- Live weather via the [Open-Meteo](https://open-meteo.com/) API (no key required) — temperature, feels-like, humidity, wind — located from your current GPS fix or a configurable fallback coordinate, auto-refreshed every 10 minutes.

### 🔳 QR Code
- **Information QR** — a one-click bank of ready-made codes: your contact card (vCard), a GitHub link, a music/playlist link, a "Free Wi-Fi" network share, a Google shortcut, a hidden/secret message, and a live QR for whatever network you last connected through *Connect AP*.
- **Custom QR** — the watch spins up a tiny web page (over your saved Wi-Fi, or its own hotspot as a fallback) where you can type text/a link from your phone, **or upload a photo of an existing QR code** (decoded client-side in the browser) to have the watch redraw it on its own screen.

### 🔐 Password Vault
- A PIN/keyboard-gated vault screen for storing short secrets locally on the device.

### ⚙️ Settings
- **Display** — 5-step brightness, screen orientation (Normal, Right, Flip, and Left), auto-dim timeout, light/dark theme.
- **LED Matrix** — the status RGB LED: Off / Auto (reacts to whatever page you're on) / Solid / Rainbow / Blink / Breathe / Multi-color Blink / Multi-color Breathe, with adjustable color, speed, and brightness.
- **System** — live diagnostics: radio states, GPS fix, free heap/PSRAM, uptime.
- **About** — chip model, core count & clock speed, flash/PSRAM size, SDK version, MAC address, and a summary of the attached peripherals.

### 🧑 Watch Face
- A dedicated full-screen digital clock face (large stylized digits, date, satellite count, temperature) reachable with a quick gesture from anywhere in the UI.

---

## 🧰 Hardware

### Bill of materials
| Part | Notes |
|---|---|
| ESP32-S3 dev board | Needs native USB/ADC + PSRAM for the double-buffered canvas |
| ST7789 240×280 SPI TFT | |
| Analog joystick module (X/Y + click) | |
| NEO-6M (or similar) GPS module | UART, 9600 baud |
| SX1278 LoRa module | 433 MHz |
| NRF24L01+ module | 2.4 GHz |
| IR receiver + IR LED (+ driver transistor) | |
| WS2812 addressable RGB LED | Uses the ESP32-S3's built-in `rgbLedWrite()` |

### Pin map
| Peripheral | Signal | GPIO |
|---|---|---|
| **Display (SPI)** | MOSI | 11 |
| | SCLK | 13 |
| | MISO | 12 |
| | CS | 14 |
| | DC | 18 |
| | RST | 7 |
| | Backlight (PWM) | 6 |
| **Joystick** | X axis | 15 |
| | Y axis | 16 |
| | Button (SW) | 17 |
| **GPS (UART1)** | RX | 1 |
| | TX | 2 |
| **LoRa (shared SPI)** | CS / NSS | 10 |
| | RST | 9 |
| | DIO0 | 8 |
| **NRF24 (shared SPI)** | CE | 21 |
| | CSN | 47 |
| **IR** | Receiver | 4 |
| | Transmitter | 5 |
| **Status LED** | WS2812 data | 48 |

> LoRa and NRF24 share the display's SPI bus with their own chip-select lines; the sketch asserts/deasserts CS pins carefully when switching radios.

---

## 🧩 Software & libraries

Built against the **ESP32 Arduino core** (ESP32-S3 target, PSRAM enabled). Install these libraries via the Arduino Library Manager (or `platformio.ini`):

| Library | Used for |
|---|---|
| `NimBLE-Arduino` (2.x) | Bluetooth LE scanning + BLE HID remote |
| `LoRa` (sandeepmistry) | SX1278 driver |
| `RF24` (TMRh20) | NRF24L01+ driver / spectrum sweep |
| `TinyGPSPlus` | NMEA parsing |
| `Adafruit GFX` + `Adafruit ST7789` | Display driver + canvas |
| `PNGdec` | Decoding OpenStreetMap tiles for the on-device GPS map |
| `IRremote` (4.x) | IR capture/decode/send — `RAW_BUFFER_LENGTH` is overridden **before** including the library so long AC-remote frames don't overflow |
| `QRCode` (ricmoo) | On-device QR code generation |
| Built-in: `WiFi`, `HTTPClient`, `WiFiClientSecure`, `WebServer`, `ESPmDNS`, `Preferences`, `esp_wifi`, `esp_adc/adc_oneshot` (optional) | Networking, embedded web servers, flash storage, promiscuous Wi-Fi sniffing, ADC |

No API keys are required — weather and reverse-geocoding use free, keyless public endpoints (Open-Meteo, BigDataCloud, Nominatim).

---

## 🚀 Getting started

1. **Install tooling**: Arduino IDE (or PlatformIO) with the ESP32 board package, targeting an ESP32-S3 board with PSRAM enabled.
2. **Install the libraries** listed above.
3. **Wire up your hardware** following the pin map (or edit the `#define`s at the top of the sketch to match your own wiring).
4. **Set your own values** in the `USER SETTINGS` block — at minimum, your default coordinates/timezone, Wi-Fi hotspot credentials for the QR page, and anything you don't want left at the sample defaults (see [Configuration](#-configuration-reference) below).
5. **Flash it** — set the board's loop task stack size is already bumped via `SET_LOOP_TASK_STACK_SIZE(16 * 1024)` in the sketch, no extra config needed there.
6. Power on — the display fades in on the main menu.

---

## 🎮 Controls

| Input | Action |
|---|---|
| Joystick **up / down** | Move through the menu or current list |
| Joystick **click** | Select / confirm |
| Joystick **held right** | Go back a level |
| Joystick **held left** | Jump to the Watch Face (from anywhere) |
| **Long-press** the button (~0.7 s) | Context action — e.g. delete a saved LoRa message, freeze/resume the NRF24 spectrum view, unpair BLE devices, back out of a text field |
| Joystick while an **on-screen keyboard** is open | Moves the key cursor (left/right between keys, up/down between rows) |

---

## 🗺️ Menu map

```
Main Menu
├─ Wi-Fi
│  ├─ Wi-Fi Scan
│  ├─ Connect AP
│  └─ Radar
├─ Bluetooth
│  ├─ BLE Scan
│  ├─ BLE Radar
│  └─ Media Cmd            (BLE HID remote)
├─ GPS
│  ├─ Position             (+ Place lookup)
│  ├─ Live Location         (on-device map + GPS trail)
│  └─ Tracker              (live map + Traccar upload)
├─ LoRa
│  ├─ Status
│  └─ Chat
│     ├─ Saved messages
│     ├─ Custom message
│     └─ Received
├─ NRF24
│  ├─ Information
│  └─ Spectrum             (Bars / Waterfall / Wi-Fi load / Device ID)
├─ IR Remote
│  ├─ Capture
│  ├─ Sender
│  ├─ Custom
│  └─ Presets
├─ Clock
├─ Date
├─ Weather
├─ QR Code
│  ├─ Information QR       (Contact / GitHub / Music / Free Wi-Fi / Google / Secret / My Wi-Fi)
│  └─ Custom QR            (phone web page)
├─ Password                (Vault)
└─ Settings
   ├─ Display
   ├─ LED Matrix
   ├─ System
   └─ About

Watch Face — reachable by a left joystick-hold from any screen
```

---

## 🌐 On-device web pages

WatchOut serves two tiny self-contained web pages directly from the ESP32 — no app required:

- **GPS Tracker map** — `http://watchout.local/` (or the shown IP) renders a live Leaflet/OpenStreetMap view with your current position and trail, polling `/loc` every few seconds.
- **Custom QR submission page** — opened from *QR Code → Custom QR*, lets you type text/a URL from your phone's browser, or pick a photo containing a QR code (decoded in-browser via the native `BarcodeDetector` API or a `jsQR` fallback) and push it straight to the watch's screen. It runs over your saved Wi-Fi when available, or its own fallback hotspot otherwise.

---

## 🛠️ Configuration reference

All of the following live in the `USER SETTINGS` block at the top of the sketch:

| Define | Default | Purpose |
|---|---|---|
| `WIFI_TX_POWER` | `WIFI_POWER_11dBm` | Wi-Fi radio transmit power |
| `DEFAULT_LAT` / `DEFAULT_LON` | `23.40` / `88.49` | Fallback coordinates used for weather when there's no GPS fix |
| `DEFAULT_TZ_MIN` | `330` (UTC+5:30) | Default timezone offset in minutes |
| `CLOCK_24H` | `false` | 12 h vs 24 h clock format |
| `TRACKER_SERVER` / `TRACKER_ID` / `TRACKER_INTERVAL_S` | Traccar demo server / `watchout01` / `15` | Live GPS tracker upload target and interval |
| `TRACKER_LORA_BEACON` / `TRACKER_BEACON_S` | `0` / `30` | Optionally also broadcast position over LoRa |
| `QR_AP_SSID` / `QR_AP_PASS` | `WatchOut-QR` / `watchout123` | Fallback hotspot credentials for the Custom QR web page |
| `QR_OWNER_NAME` / `QR_OWNER_PHONE` | — | Contact info baked into the vCard "Contact" QR |
| `QR_MUSIC_LINK` / `QR_SECRET_TEXT` | — | Payloads for the Music / Secret Msg information QR codes |
| `LCD_SPI_HZ` | `40 MHz` | Display SPI clock (raise if your wiring is short and clean) |
| `FRAME_MS` | `16` (~60 fps) | UI animation frame interval |
| `NRF_SAMPLES` / `NRF_DWELL_US` / `NRF_SLICE_US` | `4` / `140` / `6000` | Spectrum analyzer sweep accuracy vs. responsiveness tuning |

> ⚠️ Change `QR_AP_PASS`, the Traccar target, and any personal info before flashing a device you'll actually carry around.

---

## ⚠️ Legal & responsible use

This project includes radio-monitoring features (Wi-Fi scanning/sniffing, BLE scanning, a 2.4 GHz spectrum analyzer with automatic device identification). These are intended for **learning about RF/network behavior and testing your own devices and networks**. Passive Wi-Fi scanning and probe-request monitoring may be regulated differently depending on your country — check your local laws before using the Radar or spectrum features in public or on networks/devices you don't own or have explicit permission to observe. BLE Radar passively displays advertisement signal strength; it does not determine device direction or exact location. The BLE HID remote emulates a standard input device and is intended for controlling your own paired devices.

---

## 🤝 Contributing

Issues and pull requests are welcome — new protocol decoders, additional IR presets, UI polish, and hardware variants (different displays, radios, or pinouts) are all fair game.

## 📄 License

Released under the [MIT License](LICENSE). Feel free to swap in whichever license suits your project — add a `LICENSE` file at the repo root to match the badge above.

## 🙏 Acknowledgments

Built on top of the excellent `NimBLE-Arduino`, `LoRa`, `RF24`, `TinyGPSPlus`, `Adafruit GFX/ST7789`, `IRremote`, and `QRCode` libraries, plus [Leaflet](https://leafletjs.com/)/OpenStreetMap, [Open-Meteo](https://open-meteo.com/), and [Traccar](https://www.traccar.org/) for the web-facing pieces.
